const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  mission,
  advise,
  advance,
  reconstruct,
  calibrate,
  value,
  model,
} = require("../dist/ocean");
const { opening, decide } = require("../dist/dive");
const { catalogue } = require("../dist/manifest");
const mirror = require("../data/mirror.json");
const all = ["M", "TX", "B"];
const drift = require("../data/drift.json");
const states = [opening()];
for (const cmd of drift) {
  const actor =
    cmd.action === "publish"
      ? "scientist"
      : cmd.action === "resolve"
        ? "relay"
        : "pilot";
  states.push(
    decide(states.at(-1), { ...cmd, version: states.length - 1 }, actor),
  );
}
test("charge immediately", () => assert.equal(states[2].energy, 16));
test("lost hop costs two", () => assert.equal(states[5].energy, 14));
test("lost copy absent", () => assert.ok(!states[5].copies.Bell.includes("M")));
test("review", () => assert.equal(states[19].phase, "Review"));
test("published score", () =>
  assert.equal(value(states[20].copies.Ice).total, 107));
test("shared bonus", () =>
  assert.equal(value([...all, "LOG", "TX"]).total, 90));
test("missing collection", () =>
  assert.deepEqual(value(["B"]).bonuses[0].missing, ["TX", "M"]));
test("fractional clock", () =>
  assert.equal(calibrate("Bell", 8154), (11454 * 20000) / 19940));
test("no partial fits", () =>
  assert.deepEqual(reconstruct(["B", "TX"]).fits, []));
test("Janus delay", () => assert.equal(reconstruct(all).verdict, "Delayed"));
test("Mirror alternatives", () =>
  assert.equal(reconstruct(all, mirror).verdict, "Ambiguous"));
test("one peak per emission", () => {
  const m = structuredClone(mission);
  m.tolerance = 1e5;
  m.packets.find((p) => p.id === "B").peaks = [8154, 8555];
  assert.equal(reconstruct(all, m).verdict, "Unresolved");
});
test("reject bad clock", () =>
  assert.throws(() => catalogue({ ...mission, clocks: {} })));
test("reject duplicate window", () =>
  assert.throws(() =>
    catalogue({
      ...mission,
      windows: [...mission.windows, mission.windows[0]],
    }),
  ));
test("reject extra packet", () =>
  assert.throws(() =>
    decide(states[1], { action: "wait", packet: "TX", version: 1 }, "pilot"),
  ));
test("pending blocks wait", () =>
  assert.throws(() =>
    decide(states[2], { action: "wait", version: 2 }, "pilot"),
  ));
test("no free failed branches", () =>
  assert.equal(advance(opening(), "TX", false).energy, 16));
test("zero probability tie", () =>
  assert.equal(
    advise(opening(mirror), mirror, model, { [mirror.windows[0].id]: 0 })
      .action,
    "WAIT",
  ));
// Exhaustive tree with independent transitions and scoring, no memoisation.
function enumerate(m, i, energy, hold) {
  if (i === m.windows.length) {
    const ice = hold.Ice;
    return [
      {
        expected:
          m.packets.reduce(
            (v, p) => v + (ice.includes(p.id) ? p.value : 0),
            0,
          ) +
          m.sets.reduce(
            (v, c) =>
              v + (c.requires.every((p) => ice.includes(p)) ? c.bonus : 0),
            0,
          ),
      },
    ];
  }
  const w = m.windows[i];
  const q =
    1 /
    (1 +
      Math.exp(
        -(
          model.w[0] +
          (model.w[1] * w.noise) / 100 +
          (model.w[2] * w.turbulence) / 100 +
          (model.w[3] * w.range) / 25
        ),
      ));
  const options = [
    {
      packet: "WAIT",
      cost: 0,
      expected: enumerate(m, i + 1, energy, hold)[0].expected,
    },
  ];
  for (const packet of hold[w.sender]) {
    if (energy < w.cost || hold[w.receiver].includes(packet)) continue;
    const ok = structuredClone(hold);
    ok[w.receiver].push(packet);
    const branch = (h) => enumerate(m, i + 1, energy - w.cost, h)[0].expected;
    options.push({
      packet,
      cost: w.cost,
      expected: q * branch(ok) + (1 - q) * branch(hold),
    });
  }
  const max = Math.max(...options.map((o) => o.expected));
  const best = options
    .filter((o) => max - o.expected <= 1e-6)
    .sort((a, b) => a.cost - b.cost || (a.packet < b.packet ? -1 : 1))[0];
  return [best, ...options.filter((o) => o !== best)];
}
let seed = 241872;
for (let k = 0; k < 6; k++) {
  const m = structuredClone(mirror);
  if (k)
    for (const link of m.windows) {
      seed = (seed * 16807) % 2147483647;
      link.noise = seed % 101;
      link.cost = (seed % 4) + 1;
    }
  test("independent tree " + k, () => {
    const root = opening(m);
    const expected = enumerate(m, 0, m.energy, root.copies);
    const result = advise(root, m);
    assert.equal(result.action, expected[0].packet);
    assert.equal(result.choices.length, expected.length);
    for (const opt of expected)
      assert.ok(
        Math.abs(
          opt.expected -
            result.choices.find((c) => c.packet === opt.packet).expected,
        ) < 1e-9,
      );
  });
}
