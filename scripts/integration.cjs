const assert = require("node:assert/strict");
const { login, request } = require("./rehearsal.cjs");
const { Client } = require("pg");
async function run() {
  const pilot = await login("pilot"),
    relay = await login("relay");
  const id = "check-" + Date.now(),
    path = "api/dive/" + id;
  async function call(token, cmd) {
    const response = await fetch(
      (process.env.BASE_URL || "http://127.0.0.1:3000") + "/" + path,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cmd),
      },
    );
    return response.status;
  }
  const launch = { key: "first", version: 0, action: "launch" };
  assert.equal(await call("", launch), 401);
  assert.equal(await call(relay, launch), 403);
  assert.equal(await call(pilot, { ...launch, unexpected: 0 }), 400);
  assert.equal(await call(pilot, { ...launch, outcome: "lost" }), 400);
  assert.deepEqual(
    (
      await Promise.all(
        ["first", "other"].map((key) => call(pilot, { ...launch, key })),
      )
    ).sort(),
    [201, 409],
  );
  const send = { version: 1, key: "send", action: "send", packet: "TX" };
  const sent = await request(path, pilot, send);
  assert.equal(sent.energy, 16);
  assert.equal(await call(pilot, { ...send, packet: "LOG" }), 409);
  const receipt = {
    version: 2,
    action: "resolve",
    key: "receipt",
    outcome: "lost",
  };
  const resolved = await request(path, relay, receipt);
  assert.deepEqual(await request(path, pilot, send), sent);
  assert.deepEqual(await request(path, relay, receipt), resolved);
  assert.equal(await call(relay, { ...receipt, outcome: "received" }), 409);
  assert.equal((await request(path + "?at=2", pilot)).phase, "InTransit");
  assert.equal((await request(path + "?at=0", pilot)).phase, "Ready");
  assert.equal((await request(path, pilot)).version, 3);
  assert.equal((await request(path + "/events", pilot)).length, 3);
  assert.equal(
    (await request(path + "/advice?at=0&link=W1&q=0", pilot)).action,
    "WAIT",
  );
  const m = await request("api/mission", pilot);
  for (const w of m.windows) {
    const [a, b, c, d] = m.model.w;
    assert.ok(
      Math.abs(
        w.p -
          1 /
            (1 +
              Math.exp(
                -(
                  a +
                  (b * w.noise) / 100 +
                  (c * w.turbulence) / 100 +
                  (d * w.range) / 25
                ),
              )),
      ) < 1e-12,
    );
  }
  const a = new Client(process.env.DATABASE_URL),
    b = new Client(process.env.DATABASE_URL);
  await Promise.all([a.connect(), b.connect()]);
  try {
    await a.query("begin");
    await a.query("select pg_advisory_xact_lock(hashtext($1))", [id]);
    await b.query("set lock_timeout='250ms'");
    await b.query("select pg_advisory_xact_lock(hashtext($1))", [
      id + "-independent",
    ]);
    await assert.rejects(
      b.query("select pg_advisory_xact_lock(hashtext($1))", [id]),
      { code: "55P03" },
    );
    await a.query("rollback");
    await b.query("select pg_advisory_xact_lock(hashtext($1))", [id]);
  } finally {
    await a.end();
    await b.end();
  }
  console.log(
    "HTTP, concurrent launch, replay, forecast and two-connection lock checks passed",
    id,
  );
}
run();
