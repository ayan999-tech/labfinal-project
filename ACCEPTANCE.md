# Nereid | 241872 | Local acceptance

The local application passed the final rehearsal. The full course release is partial. The repository is public at the owner's request. This differs from the private visibility in the exam brief.

## Startup

Start Docker Desktop in Linux container mode. Run from Nereid in PowerShell with Node 22.12+ or 24 available. The Windows workstation already has .env and the image. For a clean extraction only, initialize them first.

    if (!(Test-Path .env)) { node scripts/setup.cjs }
    docker build --build-arg RELEASE_ID=241872-rc2 -t nereid:rc2 .

For each start use

    $env:IMAGE="nereid:rc2"
    $env:EDGE_PORT="18080"
    docker compose -p nereidlab up -d --no-build --wait
    Invoke-RestMethod http://127.0.0.1:18080/health

Use http://127.0.0.1:18080 for React and the API. Port 8080 was unavailable on this workstation. The independent local PostgreSQL 18 profile is optional and documented in BACKEND.md. Never reuse a database volume with newly generated credentials. Stop with docker compose -p nereidlab stop.

## Rehearsal

Open three independent tabs on the same origin. Sign in as pilot, relay and scientist with the respective local role passwords. Use one fresh lowercase dive name in all tabs. The first transmission is TX. Report received from the relay. Follow data/drift.json. At v7 only B has reached Ice. At v13 all three acoustic packets have arrived. Publish after W10, inspect Signal room, omit B in preview, then clear the preview and export. Open Black box v2 to inspect the pending transmission before its receipt.

To verify the packaged evidence from a clean source directory run npm.cmd ci and npm.cmd run build first.

    npm.cmd run check
    node scripts/replay.cjs ops/janus-publication.json
    node scripts/science-check.cjs ops/mirror-publication.json
    $env:BASE_URL="http://127.0.0.1:18080"
    node --env-file=.env scripts/browser.cjs

The last command needs Google Chrome. It creates a new test dive. For native lock checks use scripts/integration.cjs against the native Janus API with DATABASE_URL set to its own PostgreSQL database.

## Local work board and release record

| Story | Acceptance criteria | Dependency | Implementation | Review |
|---|---|---|---|---|
| Pilot can plan and recover interrupted sends | Independent tree agrees and retries spend energy once | Starter b917b0a | ca11d6b backend | Automated checks passed |
| Operators share a dive | Pilot send reaches 390 px relay and scientist publishes | Backend | 29adc64 frontend | Chrome passed |
| Reviewer can verify a report | Reload matches export and altered publication fails | Both above | Local tag nereid-241872-rc1 | Acceptance passed locally |

Implementation assistance was provided by Codex. The student owns review and the individual defence. Definition of done for course release includes current tests, student review, independent feedback, reviewed pull request, approved deployment, replay and rollback verification. This local table does not document an external review.

The previous Docker image was built from the application at 29adc64. Its inspected image ID is sha256:c8acd4b504f7919f2bd62df4275e67d94ab6f4c1efc32a20513b96013944bb02. The acceptance tag adds tests, reporting and evidence. It is not a registry digest or remote promotion.

Final UI dive ui-1798713146341 reached Published v20. A direct PostgreSQL query returned 20 decisions and 20 distinct keys. The browser reopened the publication and matched its full export. The API test check-1798713090368 persisted at v3 in native PostgreSQL with migrations 1 and 2. Authentication, role denial, invalid body, concurrent launch, idempotency, version history and two-connection locking passed. The production build, type check, formatting and targeted browser checks passed. Earlier unit suite result was 32/32. The final pass did not repeat the full historical suite.

## Engineering and AI review notes

- An AI-assisted audit found the planner originally keyed only on Ice. A relay copy changes future legality. The revised key keeps all holdings. A full enumeration of the small scenario and seeded variations checks the choice and expected values. Reconsider compression if larger campaigns exceed available memory.
- Charging on receipt allowed lost packets to evade cost. Charging on acceptance is checked at the pending and lost versions. An interrupted HTTP response is retried with identical command identity. PostgreSQL remains authoritative even for cached historical reads.
- A low RMS alone can hide an out-of-tolerance observation. Ordered distinct peaks and six individual limits determine admissibility. An independent enumeration using both exported publications agreed with all locations, delays and RMS values. Revisit the constant sound-speed assumption after independent calibration.
- The final audit found that replay checked journal snapshots but ignored a changed top-level score. The revised script rejected a copy with score 999 at version 20 and accepted the unchanged record. No official evidence was edited.

## RC2 verification

The candidate image is sha256:485bc5a95e2601c9edecd836711b1d035fd834a693f234dbe83eb74e22b52712. Health reports 241872-rc2 on the local Compose stack. Chrome rehearsal ui-1798714244278 passed after the test waited for the Send TX control before requesting the outage preview. The original timing issue was a race with the Ready screen.

- ops/drill.json records the upgrade of a populated starter schema, Redis downtime and reconnection, an invalid candidate deployment, recovery on the previous image and a separate PostgreSQL container restore. Replay of the restored publication matched v20, 107 points and Delayed.
- Run node --env-file=.env scripts/drill.cjs on the original workstation with both local images, Docker, the nereidlab deployment and the recorded publication. The drill uses temporary containers and a read-only dump of the deployment.
- ops/maximum.json records all four nodes, six packets, 24 energy and 12 windows. Exact advice evaluated 110822 states in 915.59 ms at 105500 KiB process peak. TX scored 118.592 expected points against greedy 107.505. This is one maximum-size case, not a worst-case upper bound.
- npm audit identified three moderate advisories. Trivy reported 2 critical and 47 high findings before the runtime change. After removing bundled npm from the runtime and upgrading the Alpine layer, the candidate had 4 medium and 1 low finding. See ops/audit.json and ops/trivy-*.json.
- See [board](BOARD.md), [review](https://github.com/ayan999-tech/labfinal-project/pull/5) and [viva guide](VIVA.md). Independent feedback, external approval, signed-off promotion, student review and viva remain human or infrastructure dependencies.
