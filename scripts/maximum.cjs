const assert = require("node:assert/strict");
const { mission, advise } = require("../dist/ocean");
const { opening } = require("../dist/dive");
const { catalogue } = require("../dist/manifest");
const m = structuredClone(mission);
m.energy = 24;
m.windows.push({ ...m.windows[3], id: "W11" }, { ...m.windows[5], id: "W12" });
catalogue(m);
assert.deepEqual(
  [Object.keys(m.nodes).length, m.packets.length, m.energy, m.windows.length],
  [4, 6, 24, 12],
);
const { action, expected, trace, baseline, ms, processPeakKiB, explored } =
  advise(opening(m), m);
assert.ok(expected >= baseline - 1e-6 && Number.isFinite(expected));
console.log(
  JSON.stringify(
    {
      input: m,
      cpu: require("os").cpus()[0].model,
      node: process.version,
      action,
      expected,
      trace,
      baseline,
      ms,
      processPeakKiB,
      explored,
    },
    null,
    2,
  ),
);
