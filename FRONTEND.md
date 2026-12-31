# Nereid console

Open http://127.0.0.1:18080 for the replicated Janus service. Local Janus at http://127.0.0.1:3000 and Mirror at http://127.0.0.1:3001 share the local PostgreSQL database. Docker uses a separate database. Use a different dive name for each scenario.

## Start

From Nereid with Docker Desktop running and the existing private .env file, run

    docker build -t nereid:frontend .
    $env:IMAGE="nereid:frontend"
    docker compose -p nereidlab up -d --no-build --wait
    docker compose -p nereidlab exec -T edge nginx -s reload

For a clean clone, run node scripts/setup.cjs once first and add EDGE_PORT=18080 to .env. See BACKEND.md for native PostgreSQL setup. For a native run with the configured database active, use npm.cmd ci, npm.cmd run build and node --env-file=.env dist/main.js. Nest serves the compiled React app on the API origin. The optional VITE_API_URL is a public build-time API root and defaults to the same origin. Never put private settings into Vite variables.

## Demonstration

1. Open three fresh tabs on the same origin. Sign in once per tab with the pilot, relay and scientist passwords in .env. Type the same fresh lowercase name into each top bar and select Open.
2. Launch as pilot. Expand the routing choices. Set a chance to 0 or 1 or remove a window temporarily. Reset the preview. Send TX and confirm its receipt from the relay tab. Follow data/drift.json or data/passage.json for a rehearsal.
3. Open Black box and select v2 to inspect the send before the receipt. Use Before to review preceding advice. Return to live before acting. A URL such as /#/distributed-demo/signal/20 pins a specific version on the Docker deployment.
4. Publish from Contacts as the scientist after the last window. Signal room provides the clock switch, peak numbers, paths, residuals, omission previews and print action. Reset the evidence selector for official exports. Replay the downloaded file with node scripts/replay.cjs followed by the file path.

## Implementation and checks

React Router keeps dive, view and optional version in the hash. Context supplies the selected server state and commands. Redux stores omission previews by dive and version. The useRead hook ignores stale responses and refreshes only the live snapshot every 4.5 seconds. Session storage keeps the JWT and unresolved command per tab. The service records supply all mission data.

Run npm.cmd run check and npm.cmd test after building. With Chrome installed, in a separate PowerShell window run

    $env:BASE_URL="http://127.0.0.1:18080"
    node --env-file=.env scripts/browser.cjs
    $env:BASE_URL="http://127.0.0.1:3001"
    $env:SCENARIO="mirror"
    node --env-file=.env scripts/browser.cjs

AI-assisted implementation was checked using 1366px pilot and scientist sessions and a 390px relay session. The Playwright test lets the real API commit a send and deliberately interrupts the browser response. Retrying must preserve the original version sequence. It checks live handoff, preview reset, historical navigation, publication and downloaded evidence. Janus ui-1798712804237 on Docker produced 20 events, 107 points and Delayed. Mirror ui-1798712770690 produced 11 events, 72 points and Ambiguous. Screenshots are in ops/browser. Independent human usability feedback is still outstanding.
