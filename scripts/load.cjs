const { login, request } = require("./rehearsal.cjs");
const fs = require("node:fs"),
  os = require("node:os");
const base = process.env.BASE_URL || "http://127.0.0.1:3000";
async function run() {
  const token = await login("pilot"),
    run = "load-" + Date.now(),
    seed = 241872;
  const launch = { action: "launch", key: "launch", version: 0 };
  const warm = "api/dive/" + run;
  await request(warm, token, launch);
  for (let i = 0; i < 100; i++) await request(warm, token);
  const rows = [],
    start = performance.now(),
    started = new Date();
  await Promise.all(
    Array.from({ length: 20 }, async (_, client) => {
      for (let i = 0; i < 50; i++) {
        const n = client * 50 + i,
          write = (n + seed) % 10 === 0;
        const path = write ? warm + "-" + n : warm;
        const row = { n, path, write, time: new Date() };
        const t = performance.now();
        try {
          const response = await fetch(base + "/" + path, {
            method: write ? "POST" : "GET",
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: write ? JSON.stringify(launch) : undefined,
            signal: AbortSignal.timeout(5000),
          });
          row.status = response.status;
          row.node = response.headers.get("x-node");
          row.request = response.headers.get("x-request-id");
          const body = await response.json();
          row.ok = response.ok && body.version === 1;
        } catch (e) {
          row.error = e.name;
          row.ok = false;
        }
        row.ms = performance.now() - t;
        rows.push(row);
      }
    }),
  );
  const seconds = (performance.now() - start) / 1000;
  const reads = rows
    .filter((r) => r.ok && !r.write)
    .map((r) => r.ms)
    .sort((a, b) => a - b);
  const failures = rows.filter((r) => !r.ok);
  const summary = {
    run,
    started,
    seed,
    cpu: os.cpus()[0].model,
    cores: os.cpus().length,
    ram: os.totalmem(),
    seconds,
    throughput: 1000 / seconds,
    p50: reads[Math.ceil(reads.length * 0.5) - 1],
    p95: reads[Math.ceil(reads.length * 0.95) - 1],
    errors: failures.length,
    timeouts: failures.filter((r) => r.error === "TimeoutError").length,
    conflicts: failures.filter((r) => r.status === 409).length,
    nodes: {},
  };
  for (const r of rows)
    summary.nodes[r.node] = (summary.nodes[r.node] || 0) + 1;
  let confirmed = 0;
  for (const row of rows.filter((r) => r.write)) {
    const events = await request(row.path + "/events", token);
    row.committed = events.length === 1 && events[0].key === launch.key;
    if (row.committed) confirmed++;
  }
  summary.confirmed = confirmed;
  fs.mkdirSync("exports", { recursive: true });
  fs.writeFileSync(
    "exports/" + run + ".json",
    JSON.stringify({ summary, rows }),
  );
  console.log(JSON.stringify(summary));
  if (confirmed !== 100 || failures.length >= 10) process.exitCode = 1;
}
run();
