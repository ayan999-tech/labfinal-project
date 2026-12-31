const { mission, model, advise } = require("../dist/ocean");
const { opening, decide } = require("../dist/dive");
const drift = require("../data/drift.json");
const mirror = require("../data/mirror.json");
function summary(s, m, overrides) {
  const {
    action,
    expected,
    baseline,
    trace,
    explored,
    ms,
    processPeakKiB,
    choices,
  } = advise(s, m, model, overrides);
  return {
    action,
    expected,
    baseline,
    trace,
    explored,
    ms,
    processPeakKiB,
    choices,
  };
}
const constant = Object.fromEntries(
  mission.windows.map((w) => [w.id, model.constant]),
);
let s = opening();
const comparisons = [];
for (const cmd of drift) {
  if (s.phase === "Open") {
    const w = mission.windows[s.step];
    const entry = { window: w.id, version: s.version };
    for (const [label, override] of Object.entries({
      learned: {},
      constant,
      outage: { W6: 0 },
      perfect: { W5: 1 },
    })) {
      const { action, expected, trace } = summary(s, mission, override);
      entry[label] = { action, expected, trace };
    }
    comparisons.push(entry);
  }
  s = decide(
    s,
    { ...cmd, version: s.version },
    cmd.action === "resolve"
      ? "relay"
      : cmd.action === "publish"
        ? "scientist"
        : "pilot",
  );
}
console.log(
  JSON.stringify(
    {
      janus: summary(opening(), mission),
      mirror: summary(opening(mirror), mirror),
      comparisons,
    },
    null,
    2,
  ),
);
