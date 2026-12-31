import { BadRequestException } from "@nestjs/common";
import { mission, model } from "./ocean";
export function catalogue(m = mission) {
  const fail = () => {
    throw new BadRequestException("Invalid mission manifest");
  };
  try {
    const nodes = ["Kite", "Bell", "Moth", "Ice"];
    const unique = (a: string[]) =>
      a.every((x) => typeof x === "string" && x.length > 0) &&
      new Set(a).size === a.length;
    const valid = (x: number) => Number.isInteger(x) && x >= 0;
    const pair = (a: number[]) => a.length === 2 && a.every(Number.isFinite);
    const ids = m.packets.map((p) => p.id);
    if (
      Object.keys(m.nodes).length !== 4 ||
      !nodes.every((n) => pair(m.nodes[n])) ||
      !nodes
        .slice(0, 3)
        .every((n) => pair(m.clocks[n]) && m.clocks[n][1] > m.clocks[n][0]) ||
      !valid(m.energy) ||
      m.energy > 24 ||
      !ids.length ||
      ids.length > 6 ||
      !unique(ids) ||
      ids.includes("WAIT") ||
      !m.packets.every(
        (p) =>
          nodes.includes(p.source) &&
          Number.isFinite(p.value) &&
          (!p.peaks ||
            p.peaks.every(
              (v, i, a) => Number.isFinite(v) && (!i || v >= a[i - 1]),
            )) &&
          (p.id !== "TX" || p.peaks?.length === 3),
      ) ||
      m.windows.length < 4 ||
      m.windows.length > 12 ||
      !unique(m.windows.map((w) => w.id)) ||
      !m.windows.every(
        (w) =>
          nodes.includes(w.sender) &&
          nodes.includes(w.receiver) &&
          w.sender !== w.receiver &&
          valid(w.cost) &&
          [w.noise, w.turbulence, w.range].every(Number.isFinite) &&
          w.noise >= 0 &&
          w.noise <= 100 &&
          w.turbulence >= 0 &&
          w.turbulence <= 100 &&
          w.range >= 0,
      ) ||
      !unique(m.sets.map((s) => s.id)) ||
      !m.sets.every(
        (s) =>
          s.requires.length &&
          unique(s.requires) &&
          s.requires.every((id) => ids.includes(id)) &&
          Number.isFinite(s.bonus),
      ) ||
      !(m.speed > 0) ||
      !(m.tolerance >= 0) ||
      !m.grid.length ||
      !m.grid.every(Number.isFinite) ||
      !m.delays.length ||
      !m.delays.every((d) => Number.isFinite(d) && d >= 0)
    )
      fail();
  } catch {
    return fail();
  }
  return { mission: m, model };
}
