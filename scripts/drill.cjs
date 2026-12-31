// All write operations use new containers on a private network.
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
const prefix = "nereid-check-" + Date.now(),
  names = new Set();
const output = { started: new Date(), prefix };
const env = {
  ...process.env,
  POSTGRES_PASSWORD: require("crypto").randomBytes(24).toString("hex"),
};
env.DATABASE_URL =
  "postgres://ocean:" + env.POSTGRES_PASSWORD + "@" + prefix + "-db:5432/ocean";
env.REDIS_URL = "redis://" + prefix + "-cache:6379";
function docker(args, input) {
  return execFileSync("docker", args, {
    env,
    input,
    stdio: ["pipe", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
    timeout: 60000,
  });
}
const run = (...args) => docker(args).toString().trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 40; i++) {
    try {
      const value = await fn();
      if (value) return value;
    } catch {}
    await wait(500);
  }
  throw Error("Readiness timeout");
}
function container(n, image, ...args) {
  const name = prefix + "-" + n;
  const id = run(
    "run",
    "-d",
    "--name",
    name,
    "--network",
    prefix,
    ...args,
    image,
  );
  names.add(id);
  return id;
}
const pg = "postgres:17-alpine";
async function database(name) {
  const id = container(
    name,
    pg,
    "-e",
    "POSTGRES_USER=ocean",
    "-e",
    "POSTGRES_PASSWORD",
  );
  await until(() =>
    run("exec", id, "pg_isready", "-h", "127.0.0.1", "-U", "ocean").includes(
      "accepting",
    ),
  );
  return id;
}
function sql(id, query) {
  return docker(
    [
      "exec",
      "-i",
      id,
      "psql",
      "-XqAt",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "ocean",
      "-d",
      "ocean",
    ],
    query,
  )
    .toString()
    .trim();
}
async function main() {
  run("network", "create", prefix);
  try {
    const db = await database("db");
    const record = require("../ops/janus-publication.json"),
      e = record.events[0];
    const quote = (o) => "'" + JSON.stringify(o).replaceAll("'", "''") + "'";
    sql(
      db,
      fs.readFileSync("ops/schema.sql", "utf8") +
        "\ninsert into dive values ('legacy'," +
        quote(e.snapshot) +
        "); insert into decision(dive,version,actor,key,command,snapshot,at) values ('legacy',1,'pilot','legacy'," +
        quote({ ...e.command, key: "legacy" }) +
        "," +
        quote(e.snapshot) +
        ",'" +
        e.at +
        "');",
    );
    const cache = container("cache", "redis:7-alpine");
    const vars = [
      "DATABASE_URL",
      "REDIS_URL",
      "JWT_SECRET",
      "PILOT_PASSWORD",
      "RELAY_PASSWORD",
      "SCIENTIST_PASSWORD",
    ].flatMap((k) => ["-e", k]);
    const stable = run(
      "image",
      "inspect",
      "nereid:frontend",
      "--format",
      "{{.Id}}",
    );
    output.stable = stable;
    async function start(name) {
      const id = container(name, stable, ...vars, "-p", "127.0.0.1::3000");
      const base = "http://" + run("port", id, "3000/tcp");
      await until(() =>
        fetch(base + "/health", { signal: AbortSignal.timeout(1200) }).then(
          (r) => r.ok,
        ),
      );
      process.env.BASE_URL = base;
      return { base, id };
    }
    const service = await start("stable");
    const { login, request } = require("./rehearsal.cjs");
    const pilot = await login("pilot"),
      relay = await login("relay");
    const read = () => request("api/dive/legacy", pilot);
    assert.equal((await read()).version, 1);
    assert.deepEqual(
      JSON.parse(sql(db, "select snapshot from decision where version=1")),
      e.snapshot,
    );
    output.migration = sql(
      db,
      "select string_agg(version::text,',' order by version) from nereid_migrations",
    );
    assert.equal(output.migration, "1,2");
    await read();
    assert.equal(
      run("exec", cache, "redis-cli", "exists", "nereid:v2:legacy:1"),
      "1",
    );
    run("stop", "-t", "1", cache);
    assert.equal((await read()).version, 1);
    await request("api/dive/legacy", pilot, {
      version: 1,
      key: "s",
      action: "send",
      packet: "TX",
    });
    const receipt = {
      version: 2,
      key: "r",
      action: "resolve",
      outcome: "received",
    };
    const after = await request("api/dive/legacy", relay, receipt);
    assert.deepEqual(await request("api/dive/legacy", relay, receipt), after);
    assert.equal((await read()).version, 3);
    run("start", cache);
    await until(async () => {
      await read();
      return (
        run("exec", cache, "redis-cli", "exists", "nereid:v2:legacy:3") === "1"
      );
    });
    output.cache =
      "v1 warm, offline send and receipt, retry returned original, v3 cached after recovery";
    run("stop", "-t", "1", service.id);
    const candidate = run(
      "image",
      "inspect",
      "nereid:rc2",
      "--format",
      "{{.Id}}",
    );
    output.candidate = candidate;
    assert.notEqual(stable, candidate);
    const bad = container("bad", candidate, ...vars, "-e", "JWT_SECRET=");
    assert.notEqual(run("wait", bad), "0");

    assert.ok(run("inspect", "--format", "{{.State.ExitCode}}", bad) === "1");
    const restored = await start("rollback");
    const resumed = await fetch(restored.base + "/api/dive/legacy", {
      headers: { Authorization: "Bearer " + pilot },
    }).then((r) => r.json());
    assert.equal(resumed.version, 3);
    assert.equal(resumed.energy, 16);
    assert.deepEqual(resumed.copies.Bell, after.copies.Bell);
    output.rollback =
      "Invalid signing configuration exited 1. Prior image and settings restored. Original JWT read v3 and energy 16.";
    const other = await database("restore");
    const source = run("compose", "-p", "nereidlab", "ps", "-q", "db");
    const backup = docker([
      "exec",
      source,
      "pg_dump",
      "-Fc",
      "-U",
      "ocean",
      "ocean",
    ]);
    docker(
      [
        "exec",
        "-i",
        other,
        "pg_restore",
        "--exit-on-error",
        "-U",
        "ocean",
        "-d",
        "ocean",
      ],
      backup,
    );
    const id = record.id;
    assert.match(id, /^[a-z0-9-]+$/);
    const frozen = JSON.parse(
      sql(other, "select catalogue from dive where id='" + id + "'"),
    );
    const events = JSON.parse(
      sql(
        other,
        "select json_agg(json_build_object('actor',actor,'command',command::json,'snapshot',snapshot::json,'response',response::json,'version',version) order by version) from decision where dive='" +
          id +
          "'",
      ),
    );
    assert.deepEqual(
      JSON.parse(sql(other, "select state from dive where id='" + id + "'")),
      events.at(-1).snapshot,
    );
    fs.mkdirSync("exports", { recursive: true });
    fs.writeFileSync(
      "exports/restore-check.json",
      JSON.stringify({ frozen, events, state: record.state }),
    );
    const final = JSON.parse(
      execFileSync(process.execPath, [
        "scripts/replay.cjs",
        "exports/restore-check.json",
      ]),
    );
    output.restore = {
      source: source.slice(0, 12),
      target: other.slice(0, 12),
      id,
      bytes: backup.length,
      version: final.version,
      score: final.score.total,
      verdict: final.science.verdict,
    };
    output.finished = new Date();
    fs.writeFileSync("ops/drill.json", JSON.stringify(output, null, 2));
    console.log(output);
  } finally {
    for (const id of [...names].reverse()) run("rm", "-f", "-v", id);
    run("network", "rm", prefix);
  }
}
main().catch((e) => {
  console.error(
    e.message,
    e.stderr?.toString().slice(-400),
    e.stack.split("\n").filter((s) => s.includes("drill.cjs")),
  );
  process.exitCode = 1;
});
