// Independent enumeration for a complete exported Trace record.
const assert = require("node:assert/strict");
const input = JSON.parse(require("fs").readFileSync(process.argv[2]));
const m = input.frozen.mission;
const delivered = new Set();
for (const e of input.events) {
  if (e.command.outcome !== "received") continue;
  const w = m.windows[e.snapshot.step - 1];
  if (w.receiver === "Ice") delivered.add(e.snapshot.receipts.at(-1).packet);
}
function readings(id) {
  assert(delivered.has(id), "Missing recording " + id);
  const p = m.packets.find((r) => r.id === id);
  const [a, b] = m.clocks[p.source];
  return p.peaks.map((t) => ((t - a) / (b - a)) * 20000);
}
const tx = readings("TX");
function triples(a) {
  const list = [];
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++)
      for (let k = j + 1; k < a.length; k++) list.push([i, j, k]);
  return list;
}
const receivers = ["B", "M"].map((id) => {
  const a = readings(id);
  return { a, options: triples(a) };
});
const candidates = [];
for (const x of m.grid)
  for (const y of m.grid)
    for (const delay of m.delays) {
      const distance = ([u, v]) => Math.sqrt((u - x) ** 2 + (v - y) ** 2);
      const residuals = receivers.map(({ a, options }, i) => {
        const shift =
          delay +
          (1000 *
            (distance(m.nodes.Kite) +
              distance(i ? m.nodes.Moth : m.nodes.Bell))) /
            m.speed;
        return options.map((indices) =>
          indices.map((j, k) => a[j] - tx[k] - shift),
        );
      });
      let best;
      for (const left of residuals[0])
        for (const right of residuals[1]) {
          const errors = left.concat(right);
          const peak = Math.max(...errors.map(Math.abs));
          const rms = Math.sqrt(errors.reduce((n, v) => n + v * v, 0) / 6);
          const excess = Math.max(0, peak - m.tolerance);
          if (
            !best ||
            excess < best.excess ||
            (excess === best.excess && rms < best.rms)
          )
            best = { x, y, delay, rms, excess, errors };
        }
      if (best) candidates.push(best);
    }
candidates.sort(
  (a, b) =>
    a.excess - b.excess ||
    a.rms - b.rms ||
    a.delay - b.delay ||
    a.x - b.x ||
    a.y - b.y,
);
const fits = candidates.filter((c) => c.excess === 0);
const actual = input.state.science.fits;
assert.equal(fits.length, actual.length);
fits.forEach((f, i) => {
  for (const key of ["x", "y", "delay"]) assert.equal(f[key], actual[i][key]);
  assert(Math.abs(f.rms - actual[i].rms) < 1e-8);
});
console.log(
  JSON.stringify({ fits, closestRejected: candidates[fits.length] }, null, 2),
);
