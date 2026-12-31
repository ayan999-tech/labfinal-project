const { opening, view, decide } = require("../dist/dive");
const input = JSON.parse(require("node:fs").readFileSync(process.argv[2]));
const events = input.events ?? input;
const m = input.frozen?.mission;
const at = Number(process.argv[3] ?? events.length);
if (!Number.isInteger(at) || at < 0 || at > events.length)
  throw Error("Unknown decision");
let state = opening(m);
for (const e of events.slice(0, at)) {
  if (e.version !== state.version + 1) throw Error("Unexpected order");
  state = decide(state, e.command, e.actor, m);
  require("node:assert/strict").deepEqual(
    state,
    e.snapshot,
    "Divergence at version " + e.version,
  );
  const computed = view(state, m);
  if (e.response)
    require("node:assert/strict").deepEqual(
      Object.fromEntries(Object.keys(e.response).map((k) => [k, computed[k]])),
      e.response,
      "Evidence divergence at " + e.version,
    );
}
const result = view(state, m);
if (at === events.length && input.state) {
  const { frozen, ...published } = input.state;
  const assert = require("node:assert/strict");
  assert.deepEqual(
    published,
    result,
    "Published state diverges at version " + at,
  );
  if (frozen)
    assert.deepEqual(frozen, input.frozen, "Frozen catalogue mismatch");
}
console.log(JSON.stringify(result, null, 2));
