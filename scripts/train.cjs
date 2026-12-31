const rows = require("../data/archive.json");
const x = (s) => [1, s.noise / 100, s.turbulence / 100, s.range / 25];
const w = [0, 0, 0, 0];
const predict = (s) =>
  1 / (1 + Math.exp(-x(s).reduce((a, b, i) => a + b * w[i], 0)));
const train = rows.filter((r) => r.batch <= 75);
for (let epoch = 0; epoch < 160; epoch++)
  for (const s of train) {
    let delta = s.received - predict(s);
    x(s).forEach((v, i) => (w[i] += 0.025 * v * delta));
  }
const validation = rows.filter((s) => s.batch > 75 && s.batch <= 90);
const brier =
  validation.reduce((a, s) => a + (s.received - predict(s)) ** 2, 0) /
  validation.length;
const constant = train.reduce((a, r) => a + r.received, 0) / train.length;
const model = {
  version: "logit-2",
  w,
  constant,
  developmentBrier: brier,
  trainingRows: train.length,
  features: ["bias", "noise/100", "turbulence/100", "range/25"],
  command: "npm run train",
  archive: require("crypto")
    .createHash("sha256")
    .update(JSON.stringify(rows))
    .digest("hex"),
};
require("node:fs").writeFileSync(
  "data/model.json",
  JSON.stringify(model, null, 2),
);
console.log(model);
