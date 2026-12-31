import {
  IsString,
  IsInt,
  IsIn,
  Length,
  Matches,
  IsOptional,
  Min,
} from "class-validator";
import {
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { Position, mission, available, value, reconstruct } from "./ocean";
export class Login {
  @IsIn(["pilot", "relay", "scientist"]) name!: string;
  @IsString() @Length(8, 120) password!: string;
}
export class Command {
  @Matches(/^[A-Za-z0-9_-]{1,80}$/) key!: string;
  @IsInt() @Min(0) version!: number;
  @IsIn(["launch", "send", "resolve", "wait", "publish"]) action!: string;
  @IsOptional() @IsString() packet?: string;
  @IsOptional() @IsIn(["received", "lost"]) outcome?: string;
}
type Receipt = { window: string; packet: string; result: string };
export type State = Position & {
  version: number;
  phase: string;
  pending: string;
  receipts: Receipt[];
};
export function opening(m = mission): State {
  const copies: Record<string, string[]> = {};
  for (const n of Object.keys(m.nodes))
    copies[n] = m.packets.filter((p) => p.source === n).map((p) => p.id);
  return {
    copies,
    step: 0,
    energy: m.energy,
    phase: "Ready",
    version: 0,
    pending: "",
    receipts: [],
  };
}
export function decide(before: State, c: Command, actor: string, m = mission) {
  if (
    (c.action === "send" ? !c.packet : c.packet !== undefined) ||
    (c.action === "resolve" ? !c.outcome : c.outcome !== undefined)
  )
    throw new BadRequestException("Invalid action payload");

  const role =
    c.action === "resolve"
      ? "relay"
      : c.action === "publish"
        ? "scientist"
        : "pilot";
  if (actor !== role) throw new ForbiddenException();
  if (c.version !== before.version)
    throw new ConflictException("Version conflict");
  const s = structuredClone(before);
  const w = m.windows[s.step];
  if (c.action === "launch" && s.phase === "Ready") s.phase = "Open";
  else if (c.action === "send" && s.phase === "Open" && w) {
    if (!c.packet || !available(s, m).includes(c.packet))
      throw new BadRequestException("Packet unavailable");
    s.energy -= w.cost;
    s.pending = c.packet;
    s.phase = "InTransit";
  } else if (
    (c.action === "wait" && s.phase === "Open") ||
    (c.action === "resolve" && s.phase === "InTransit")
  ) {
    if (!w || (c.action === "resolve" && !c.outcome))
      throw new BadRequestException("Invalid receipt");
    s.receipts.push({
      window: w.id,
      packet: s.pending,
      result: c.outcome || "skipped",
    });
    if (c.outcome === "received") s.copies[w.receiver].push(s.pending);
    s.step++;
    s.pending = "";
    s.phase = s.step === m.windows.length ? "Review" : "Open";
  } else if (c.action === "publish" && s.phase === "Review")
    s.phase = "Published";
  else throw new ConflictException("Action not available");
  s.version++;
  return s;
}
export function view(s: State, m = mission) {
  const science = reconstruct(s.copies.Ice, m);
  const absent = science.missing.map((packet) => {
    const holders = Object.keys(s.copies).filter((n) =>
      s.copies[n].includes(packet),
    );
    // Earliest affordable paths in contact order, assuming successful hops.
    const costs = new Map(holders.map((n) => [n, 0]));
    for (let i = s.step; i < m.windows.length; i++) {
      const w = m.windows[i];
      if (i === s.step && s.pending && s.pending !== packet) continue;
      const cost =
        (costs.get(w.sender) ?? Infinity) +
        (i === s.step && s.pending ? 0 : w.cost);
      if (cost <= s.energy && cost < (costs.get(w.receiver) ?? Infinity))
        costs.set(w.receiver, cost);
    }
    return { packet, holders, reachable: costs.has("Ice") };
  });
  return {
    ...s,
    absent,
    window: m.windows[s.step] || null,
    available: s.phase === "Open" ? available(s, m) : [],
    score: value(s.copies.Ice, m),
    science,
  };
}
