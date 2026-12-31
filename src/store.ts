import { readFileSync } from "node:fs";
import { catalogue } from "./manifest";
import { isDeepStrictEqual } from "node:util";
import {
  DataSource,
  Entity,
  Column,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";
import {
  Injectable,
  ServiceUnavailableException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { createClient } from "redis";
import { Command, State, decide, opening, view } from "./dive";
import { Counter } from "prom-client";
@Entity()
export class Dive {
  @PrimaryColumn() id!: string;
  @Column("simple-json", { nullable: true }) catalogue!: ReturnType<
    typeof catalogue
  >;
  @Column("simple-json") state!: State;
}
@Entity()
@Index(["dive", "version"], { unique: true })
@Index(["dive", "key"], { unique: true })
export class Decision {
  @PrimaryGeneratedColumn() seq!: number;
  @Column() dive!: string;
  @Column() version!: number;
  @Column() actor!: string;
  @Column() key!: string;
  @Column("simple-json") command!: Command;
  @Column("simple-json") snapshot!: State;
  @Column("simple-json", { nullable: true }) response!: ReturnType<typeof view>;
  @Column("varchar", { nullable: true }) request!: string;
  @Column() at!: string;
}
const url = process.env.DATABASE_URL;
const common = { entities: [Dive, Decision], synchronize: !url };
export const db = new DataSource(
  url
    ? { type: "postgres", url, ...common }
    : {
        type: "sqljs",
        location: process.env.DB_FILE || "nereid.sqlite",
        autoSave: true,
        ...common,
      },
);
const hits = new Counter({
  name: "nereid_cache_reads_total",
  help: "Read paths",
  labelNames: ["result"],
});
const commits = new Counter({
  name: "nereid_decisions_total",
  help: "Decisions",
  labelNames: ["action"],
});
const cache = process.env.REDIS_URL
  ? createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true })
  : null;
cache?.on("error", () => console.warn("Cache offline"));
export async function init() {
  await db.initialize();
  if (url)
    await db.transaction(async (tx) => {
      await tx.query("SELECT pg_advisory_xact_lock(22771,1)");
      await tx.query(
        "CREATE TABLE IF NOT EXISTS nereid_migrations(version integer primary key)",
      );
      for (const [i, file] of ["schema", "002"].entries()) {
        if (
          (
            await tx.query("SELECT 1 FROM nereid_migrations WHERE version=$1", [
              i + 1,
            ])
          ).length
        )
          continue;
        await tx.query(readFileSync("ops/" + file + ".sql", "utf8"));
        await tx.query("INSERT INTO nereid_migrations VALUES ($1)", [i + 1]);
      }
    });
  if (cache)
    void cache.connect().catch(() => console.warn("Cache unavailable"));
}
@Injectable()
export class Ledger {
  private tail = Promise.resolve();
  async events(id: string) {
    return db
      .getRepository(Decision)
      .find({ where: { dive: id }, order: { version: "ASC" } });
  }
  async read(id: string, cut?: number) {
    const dive = await db.getRepository(Dive).findOneBy({ id });
    const frozen = dive?.catalogue ?? catalogue();
    const version = cut ?? dive?.state.version ?? 0;
    if (
      !Number.isSafeInteger(version) ||
      version < 0 ||
      version > (dive?.state.version ?? 0)
    )
      throw new BadRequestException("Unknown version");
    if (!version)
      return { ...view(opening(frozen.mission), frozen.mission), frozen };
    const k = "nereid:v2:" + id + ":" + version;
    const cached = cache?.isReady ? await cache.get(k).catch(() => null) : null;
    if (cached) {
      hits.inc({ result: "hit" });
      return JSON.parse(cached);
    }
    hits.inc({ result: "miss" });
    const row = await db
      .getRepository(Decision)
      .findOneByOrFail({ dive: id, version });
    const data = {
      ...(row.response ?? view(row.snapshot, frozen.mission)),
      frozen,
    };
    if (cache?.isReady)
      await cache.set(k, JSON.stringify(data), { EX: 60 }).catch(() => null);
    return data;
  }
  async apply(id: string, c: Command, actor: string, request = "local") {
    let accepted = false;
    const run = () =>
      db.transaction(async (manager) => {
        const repo = manager.getRepository(Dive);
        if (url) await manager.query("SET LOCAL lock_timeout='3s'");
        if (url)
          await manager.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
            id,
          ]);
        let dive = await repo.findOne({
          where: { id },
          ...(url ? { lock: { mode: "pessimistic_write" as const } } : {}),
        });
        const frozen = dive?.catalogue ?? catalogue();
        if (!dive) dive = repo.create({ id, state: opening(frozen.mission) });
        dive.catalogue = frozen;
        const journal = manager.getRepository(Decision);
        const prev = await journal.findOneBy({ dive: id, key: c.key });
        if (prev) {
          if (
            prev.actor !== actor ||
            !isDeepStrictEqual(prev.command, JSON.parse(JSON.stringify(c)))
          )
            throw new ConflictException("Key taken");
          return prev.response ?? view(prev.snapshot, frozen.mission);
        }
        dive.state = decide(dive.state, c, actor, frozen.mission);
        const response = view(dive.state, frozen.mission);
        await repo.save(dive);
        await journal.insert({
          dive: id,
          version: dive.state.version,
          key: c.key,
          actor,
          command: c,
          snapshot: dive.state,
          response,
          request,
          at: new Date().toISOString(),
        });
        accepted = true;
        return response;
      });
    const op = url ? run() : this.tail.then(run);
    if (!url)
      this.tail = op.then(
        () => {},
        () => {},
      );
    const state = await op.catch((error) => {
      if (error.code === "55P03")
        throw new ConflictException("Dive busy, retry with the same key");
      if (["ECONNREFUSED", "ECONNRESET", "57P01", "57P03"].includes(error.code))
        throw new ServiceUnavailableException("Database unavailable");
      throw error;
    });
    if (accepted) commits.inc({ action: c.action });

    return state;
  }
}
