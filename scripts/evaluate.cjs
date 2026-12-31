const rows = require("../data/archive.json");
const { probability } = require("../dist/ocean");
const train = rows.filter((r) => r.batch <= 75),
  test = rows.filter((r) => r.batch > 90);
const mean = (a) => a.reduce((n, v) => n + v, 0) / a.length;
const constant = mean(train.map((s) => s.received));
function summary(predict, test) {
  const bins = Array.from({ length: 5 }, () => []);
  const obs = test.map((row) => {
    const p = predict(row);
    bins[Math.min(4, Math.floor(p * 5))].push({ p, y: row.received });
    return (p - row.received) ** 2;
  });
  return {
    n: obs.length,
    observed: mean(test.map((r) => r.received)),
    brier: mean(obs),
    bands: bins.map((b, i) => ({
      lower: i / 5,
      n: b.length,
      predicted: mean(b.map((s) => s.p)),
      observed: mean(b.map((s) => s.y)),
    })),
  };
}

// Split at 15 hundreds of metres before computing holdout metrics.
function cell(r) {
  return [r.noise >= 50, r.turbulence >= 50, r.range >= 15].join("-");
}
const table = new Map();
for (const r of train) {
  const entry = table.get(cell(r)) ?? { n: 0, y: 0 };
  entry.n++;
  entry.y += r.received;
  table.set(cell(r), entry);
}
const { w } = require("../data/model.json");
function independent(r) {
  const p =
    1 /
    (1 +
      Math.exp(
        -(
          w[0] +
          (w[1] * r.noise) / 100 +
          (w[2] * r.turbulence) / 100 +
          (w[3] * r.range) / 25
        ),
      ));
  if (Math.abs(p - probability(r)) > 1e-12) throw Error("forecast mismatch");
  return p;
}
const methods = {
  constant: () => constant,
  logit: independent,
  table: (r) => {
    const c = table.get(cell(r));
    return c ? (c.y + 5 * constant) / (c.n + 5) : constant;
  },
};
const report = {};
for (const [name, fn] of Object.entries(methods)) {
  report[name] = {
    development: summary(
      fn,
      rows.filter((r) => r.batch > 75 && r.batch <= 90),
    ),
    final: summary(fn, test),
    short: summary(
      fn,
      test.filter((r) => r.range < 15),
    ),
    long: summary(
      fn,
      test.filter((r) => r.range >= 15),
    ),
  };
}
console.log(JSON.stringify(report, null, 2));
