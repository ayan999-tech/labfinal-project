import { readFileSync } from "node:fs";
export type Link = {
  id: string;
  sender: string;
  receiver: string;
  cost: number;
  noise: number;
  turbulence: number;
  range: number;
};
type Packet = { id: string; source: string; value: number; peaks?: number[] };
export type Mission = {
  name: string;
  energy: number;
  speed: number;
  clocks: Record<string, number[]>;
  nodes: Record<string, number[]>;
  grid: number[];
  delays: number[];
  tolerance: number;
  packets: Packet[];
  windows: Link[];
  sets: { id: string; requires: string[]; bonus: number }[];
};
const read = (id: string) =>
  JSON.parse(readFileSync("data/" + id + ".json", "utf8"));
export const mission: Mission = read(
  process.env.SCENARIO === "mirror" ? "mirror" : "mission",
);
export const model = read("model");
const defaultModel = model;
export type Position = {
  step: number;
  energy: number;
  copies: Record<string, string[]>;
};
export function probability(
  s: Pick<Link, "noise" | "range" | "turbulence">,
  model = defaultModel,
) {
  const x = [1, s.noise / 100, s.turbulence / 100, s.range / 25];
  return 1 / (1 + Math.exp(-x.reduce((a, v, i) => a + v * model.w[i], 0)));
}
export function value(ids: string[], m = mission) {
  const items = m.packets.filter((p) => ids.includes(p.id));
  const base = items.reduce((sum, p) => sum + p.value, 0);
  const bonuses = m.sets.map((s) => ({
    id: s.id,
    missing: s.requires.filter((id) => !ids.includes(id)),
    points: s.requires.every((id) => ids.includes(id)) ? s.bonus : 0,
  }));
  return {
    base,
    bonuses,
    total: base + bonuses.reduce((v, b) => v + b.points, 0),
  };
}
export function available(s: Position, m = mission) {
  const link = m.windows[s.step];
  if (!link || link.cost > s.energy) return [];
  return s.copies[link.sender].filter(
    (p) => !s.copies[link.receiver].includes(p),
  );
}
export function advance(
  s: Position,
  p: string,
  ok: boolean,
  m = mission,
): Position {
  const link = m.windows[s.step],
    copies = { ...s.copies };
  if (ok && p) copies[link.receiver] = [...copies[link.receiver], p];
  return {
    step: s.step + 1,
    energy: s.energy - (p ? link.cost : 0),
    copies,
  };
}

export function advise(
  root: Position & { pending?: string; version?: number },
  m = mission,
  fit = model,
  override: Record<string, number> = {},
) {
  const start = performance.now();
  type Result = {
    action: string | null;
    expected: number;
    baseline: number;
    trace: number;
  };
  const memo = new Map<string, Result>();
  const prices = new Map(m.packets.map((p) => [p.id, p.value]));
  function solve(s: Position): Result {
    const key = JSON.stringify([
      s.step,
      s.energy,
      ...Object.keys(m.nodes).map((n) => [...s.copies[n]].sort()),
    ]);
    const old = memo.get(key);
    if (old) return old;
    const result = rank(s).result;
    memo.set(key, result);
    return result;
  }
  function rank(s: Position) {
    const w = m.windows[s.step];
    if (!w) {
      const expected = value(s.copies.Ice, m).total;
      return {
        choices: [],
        result: {
          action: null,
          expected,
          baseline: expected,
          trace: Number(
            ["TX", "B", "M"].every((id) => s.copies.Ice.includes(id)),
          ),
        },
      };
    }
    const pending = s === root && root.pending;
    const legal = pending ? [pending] : available(s, m).sort();
    const greedy =
      [...legal].sort((a, b) => prices.get(b)! - prices.get(a)!)[0] ?? "WAIT";
    const choices = (pending ? legal : [...legal, ""]).map((packet) => {
      const q = packet
        ? Object.hasOwn(override, w.id)
          ? override[w.id]
          : probability(w, fit)
        : 1;
      const next = (ok: boolean) =>
        solve(
          advance(
            s,
            packet,
            ok,
            pending
              ? {
                  ...m,
                  windows: m.windows.map((v) =>
                    v === w ? { ...v, cost: 0 } : v,
                  ),
                }
              : m,
          ),
        );
      const a = next(true),
        b = packet ? next(false) : a;
      return {
        packet: packet || "WAIT",
        cost: packet && !pending ? w.cost : 0,
        q,
        success: a.expected,
        failure: b.expected,
        nextSuccess: a.action ?? "Terminal",
        nextFailure: packet ? (b.action ?? "Terminal") : null,
        expected: q * a.expected + (1 - q) * b.expected,
        baseline: q * a.baseline + (1 - q) * b.baseline,
        trace: q * a.trace + (1 - q) * b.trace,
      };
    });
    const max = Math.max(...choices.map((c) => c.expected));
    choices.sort(
      (a, b) =>
        Number(max - a.expected > 1e-6) - Number(max - b.expected > 1e-6) ||
        (max - a.expected > 1e-6 ? b.expected - a.expected : 0) ||
        a.cost - b.cost ||
        (a.packet < b.packet ? -1 : 1),
    );
    const best = choices[0];
    return {
      choices,
      result: {
        action: best.packet,
        expected: best.expected,
        trace: best.trace,
        baseline: choices.find((c) => c.packet === greedy)!.baseline,
      },
    };
  }
  const { choices, result } = rank(root);
  const branches = choices.map((c) => {
    const packet = c.packet === "WAIT" ? "" : c.packet;
    function branch(ok: boolean) {
      const child = advance(root, packet, ok, m);
      if (root.pending) child.energy = root.energy;
      return {
        state: child,
        window: m.windows[child.step] ?? null,
        ...rank(child),
      };
    }
    return {
      packet: c.packet,
      ...(packet
        ? { received: branch(true), lost: branch(false) }
        : { continuation: branch(true) }),
    };
  });

  return {
    version: root.version,
    branches,
    pending: root.pending || null,
    choices,
    ...result,
    action: root.pending ? null : result.action,
    advantage: result.expected - result.baseline,
    explored: memo.size + 1,
    ms: performance.now() - start,
    processPeakKiB: process.resourceUsage().maxRSS,
  };
}
export function calibrate(node: string, t: number, m = mission) {
  const [a, b] = m.clocks[node];
  return ((t - a) * 20000) / (b - a);
}
export function reconstruct(ids: string[], m = mission) {
  const readings = m.packets
    .filter((p) => p.peaks && ids.includes(p.id))
    .map((p) => ({
      id: p.id,
      node: p.source,
      raw: p.peaks!,
      times: p.peaks!.map((t) => calibrate(p.source, t, m)),
    }));
  const tx = readings.find((r) => r.id === "TX");
  const receivers = readings.filter((r) => ["B", "M"].includes(r.id));
  const fits = [];
  if (tx && receivers.length === 2) {
    for (const x of m.grid)
      for (const y of m.grid)
        for (const delay of m.delays) {
          const distance = (id: string) =>
            Math.hypot(x - m.nodes[id][0], y - m.nodes[id][1]);
          const records = receivers.map((r) => {
            const shift =
              ((distance(tx.node) + distance(r.node)) * 1000) / m.speed + delay;

            type Hit = {
              index: number;
              target: number;
              observed: number;
              residual: number;
            };
            let matches: Hit[] = [],
              best = Infinity;
            function visit(i: number, path: Hit[], sum: number) {
              if (path.length === 3) {
                if (sum < best) {
                  best = sum;
                  matches = path;
                }
                return;
              }
              const target = tx!.times[path.length] + shift;
              for (; i < r.times.length; i++) {
                const observed = r.times[i],
                  residual = observed - target;
                if (Math.abs(residual) <= m.tolerance)
                  visit(
                    i + 1,
                    [...path, { index: i + 1, target, observed, residual }],
                    sum + residual ** 2,
                  );
              }
            }
            visit(0, [], 0);
            return { id: r.id, matches };
          });
          const errors = records.flatMap((r) =>
            r.matches.map((v) => v.residual),
          );
          const rms = Math.sqrt(
            errors.reduce((a, v) => a + v * v, 0) / errors.length,
          );
          if (errors.length === 6) fits.push({ x, y, delay, rms, records });
        }
  }
  fits.sort(
    (a, b) => a.rms - b.rms || a.delay - b.delay || a.x - b.x || a.y - b.y,
  );
  const verdict =
    !tx || receivers.length < 2
      ? "Insufficient"
      : !fits.length
        ? "Unresolved"
        : fits.every((f) => f.delay === 0)
          ? "Reflection"
          : fits.every((f) => f.delay > 0)
            ? "Delayed"
            : "Ambiguous";
  return {
    readings,
    fits,
    verdict,
    missing: ["TX", "B", "M"].filter((id) => !ids.includes(id)),
    units: "ms",
    locations: [...new Set(fits.map((f) => f.x + "," + f.y))],
  };
}
