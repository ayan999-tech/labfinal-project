# Nereid backend

## Start on this workstation

Run from Nereid. Check the two health endpoints first. Skip services already running. The separate PostgreSQL 18 cluster is in the parent directory. Its loopback port is 55432. The untracked .env holds DATABASE_URL, JWT_SECRET and PILOT_PASSWORD, RELAY_PASSWORD and SCIENTIST_PASSWORD. Keep this file and the cluster private. Use these passwords for the browser.

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' -D ../nereid-pg -l ../nereid-pg/server.log -o "-p 55432 -h 127.0.0.1" start
npm.cmd ci
npm.cmd run build
node --env-file=.env dist/main.js
```

In a second PowerShell window run Mirror with a different dive name.

```powershell
$env:SCENARIO="mirror"
$env:PORT="3001"
node --env-file=.env dist/main.js
```

On another machine run node scripts/setup.cjs once and append DATABASE_URL for a fresh PostgreSQL 17+ database with schema permissions. The API applies ops/schema.sql and ops/002.sql in a transaction under a migration lock. Existing starter rows lack original model provenance. The service falls back to the configured catalogue for such rows. Only new dives have guaranteed frozen inputs. Never point a demo at unrelated data.

## HTTP

Janus runs at http://127.0.0.1:3000 and Mirror at http://127.0.0.1:3001. GET /health checks SQL. GET /metrics exposes Prometheus data. POST /login with name and password returns a 45-minute bearer token. Use Authorization with Bearer and the token for all /api calls. Import ops/Nereid.postman_collection.json or run the scripts below.

- GET /api/mission returns the current server scenario, model and link forecasts.
- GET /api/dive/:id returns the latest state and frozen catalogue. Append ?at=0 for opening or ?at=N for a decision. Names match [a-z0-9-]{1,40}. Use distinct names across scenarios.
- POST /api/dive/:id takes key, version and action. Pilot actions are launch, wait and send with packet. Relay uses resolve with outcome received or lost. Scientist uses publish. Retry the exact same body and role after an interrupted response. Errors use 400 for input, 401 for authentication, 403 for role and 409 for conflicts.
- Append /events for the ordered journal or /export?at=N for a replay package through N. Omit at for live data.
- Append /analysis?at=N for corrected readings and one-based peak indices. Add &omit=B for an isolated preview.
- Append /advice?at=N for two levels of choices and branches. Add one of &link=W6&q=0, &remove=W6 or &constant=1. Trace is a probability. WAIT has one continuation. InTransit has no new action.

## Repeat checks

Use fresh names on each run. Run from a third shell with no SCENARIO variable.

```powershell
npm.cmd run check
npm.cmd test
node --env-file=.env scripts/integration.cjs
node --env-file=.env scripts/field.cjs data/drift.json dive-a
node scripts/replay.cjs exports/dive-a.json 7
node scripts/replay.cjs exports/dive-a.json
node scripts/compare.cjs
npm.cmd run train
npm.cmd run evaluate
$env:BASE_URL="http://127.0.0.1:3001"
node --env-file=.env scripts/field.cjs data/passage.json dive-b
node scripts/replay.cjs exports/dive-b.json
```

## Decisions and verification

- The database serializes a dive by transaction advisory lock on hashtext(id), including first launch, then locks the dive row. The wait limit is 3 seconds. Different hashes progress independently. A hash collision only causes extra waiting. Immutable journal entries store the response and request ID. A replay compares actor and complete validated input. Two independent connections verified contention and independent progress. The unique dive/version index found one row in a 100,000-row temporary copy in ops/plan.txt. Each insert also updates the primary and both unique indexes. Repeat ops/plan.sql with psql.
- Redis keys nereid:v2:<id>:<version> expire after 60 seconds. PostgreSQL supplies the latest version before lookup, so a new commit selects another key. Cache misses and unavailable Redis use SQL. The optional cache saves the journal lookup.
- A PostgreSQL custom-format dump was restored into nereid_restore on the same server. After restoring into a fresh database of that name, run node --env-file=.env scripts/restore-check.cjs janus-demo mirror-demo and replay exports/restored-janus-demo.json and exports/restored-mirror-demo.json. The restored snapshots and scientific responses matched.
- The planner memoizes step, remaining energy and sorted holdings at all four nodes. Equal Ice scores can conceal different relay copies. The full enumeration in tests/verification.test.cjs uses seed 241872, compares points within 1e-9 and checks exact identifiers. The specified decision tie window is 1e-6. See ops/comparison.json for resource measurements and branch values. Peak RSS covers the process.
- Forecast fitting uses batches 1?75 in file order with zero initial weights. Logistic regression had development Brier 0.1895 against 0.2149 for a smoothed eight-cell table and 0.2392 for the constant. Logistic regression shares slopes across sparse combinations and can miss interactions. Final Brier was 0.1630 on 480 rows. Below 15 range units it was 0.1388 on 269 rows versus 0.1939 on 211 longer links. This measures error in this sample and cannot establish a causal effect. See ops/forecast.json for calibration. The independent formula and live API agree within 1e-12.
- On Drift the learned and constant first choices agree throughout. At W3 TX beats B by 0.01672 expected points. With Trace bonus zero, ICE wins with 68.125 against TX at 67.702. The official bonus remains 38. A W6 outage first changes W3 to B and reduces opening Trace probability from 0.9870 to 0.9568. Perfect W5 first changes W5 to M and raises it to 0.9978. Exact recursion assumes independent outcomes conditional on readings.
- Janus version 7 has only B at Ice. Version 13 has all recordings. Version 20 scores 107 with zero energy. Local times 11820 and 8154 ms become 10000 and 11488.465 ms. The ordered matches are peaks 2, 3 and 5 at each receiver. Only (900,600) m with 320 ms delay survives. A delayed return could reflect instrumental buffering. Repeat with an independently timed hydrophone. The evidence cannot establish intelligence.
- Mirror version 11 scores 72. Both (300,900) m at zero delay and (600,600) m at 480 ms survive. A proposed instrument at (300,900) m would predict first arrivals near 10632.46 and 11328.53 ms respectively. This prediction is separate from the evidence.
- AI assistance covered requirements analysis, backend changes and test construction. Cross-checks included the independent small tree, known contact totals, real PostgreSQL contention, restored replay and the held-out model evaluation. Human review and the practical defence remain with the student.

## Local distributed rehearsal

Docker Desktop runs a separate Janus database. On this machine .env sets EDGE_PORT=18080 because Windows denied port 8080. Run the following from Nereid to restart the stack.

```powershell
docker build -t nereid:local .
docker compose -p nereidlab up -d --no-build --wait
$env:BASE_URL="http://127.0.0.1:18080"
node --env-file=.env scripts/rehearsal.cjs
node --env-file=.env scripts/load.cjs
```

NGINX serves http://127.0.0.1:18080, Prometheus http://127.0.0.1:9090 and Grafana http://127.0.0.1:3100. Both replica IDs returned distributed-demo version 20, Published, 107 points, Delayed. The cache recorded misses and hits on both replicas. Two reads after launch returned 1 and two after wait returned 2.

The two ops/load JSON files record seed 241872, 20 clients, 100 warm reads and 1,000 measured operations each. Each run uses 900 live reads on a single-event dive and 100 launches on independent dives. Hardware was an i7-10700 with 16 logical processors and 8.29 GB RAM.

| Run | Operations/s | Read p50 ms | Read p95 ms | Errors | Verified writes |
|---|---:|---:|---:|---:|---:|
| Healthy | 647.22 | 23.18 | 52.82 | 0 | 100 |
| West stopped | 234.55 | 19.62 | 32.72 | 0 | 100 |

At 02:12:17 Pacific west was stopped. All 1,000 operations reached east. Both IDs were observed again at 02:13:04, about 47 seconds later. Throughput dropped while p95 stayed below target. Investigate the longest requests and NGINX upstream connection times before attributing the drop. No writes were unacknowledged. The initial alert check exposed a missing rule mount. After correcting it, a second outage fired LostReplica as shown in ops/incident-alert.json. Restoring west cleared the alert and both Prometheus targets reported 1.

LostReplica fires when fewer than two targets report up for 10 seconds. Inspect target status and replica logs, restart the affected service and confirm two healthy responses and matching history. SlowRequests fires when two-minute p95 exceeds 500 ms for a minute. Inspect cache misses, CPU and query waits, reduce nonessential load and confirm p95 recovers below threshold. No external alert notifications are configured.
