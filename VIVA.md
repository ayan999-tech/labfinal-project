# Nereid practical defence

## Five-minute walkthrough

1. Open http://127.0.0.1:18080/health and confirm 241872-rc2. Sign into three independent tabs as pilot, relay and scientist and choose the same unused lowercase dive name.
2. In Contacts, show TX at W1. The expected total is 105.718 points. If it arrives, the best next action is WAIT. If lost, the best next action is M. Set W1 to zero in the preview and show WAIT. Reset before sending.
3. Send TX. At version 2 the energy has dropped from 17 to 16 and Bell has no TX yet. On the relay tab report received. Version 3 adds TX at Bell. Return to Black box v2 and show the pending packet without the later result.
4. For a completed example open /#/ui-1798713146341/signal/7, then /13 and /20 on the same origin. At v7 Ice holds only B. At v13 the Trace set is available. At v20 omit B, show Insufficient and reset. Print the report and export JSON.
5. Explain how the selected peak became evidence. Bell peak 2 has local time 8154 ms and corrected time 11488.465 ms. B was sent at v6 and received at v7. TX reached Bell at v3 and Ice at v13. Removing a recording in preview leaves all journal entries unchanged.

## Likely questions

| Question | Explanation and location |
|---|---|
| Why keep every explorer in the memo key? | Equal Ice scores can hide different relay copies. Future legal sends depend on the sender's holdings, receiver's holdings, remaining energy and next window. See src/ocean.ts. |
| Why does a loss cost energy? | The pilot spends it on acceptance. The relay only resolves the packet. Both future branches pay the same cost. See src/dive.ts. |
| What prevents duplicate commands? | The transaction locks the dive key even before the first row exists. A matching actor and complete command returns the stored response. A changed payload conflicts. See src/store.ts. |
| How does the model avoid leakage? | Only pre-send readings enter the model. Entire batches stay together in fitting, development and final partitions. Lower Brier is better. |
| Why does a delay fail to prove intelligence? | Buffering can mimic a delayed return. Independently timed repeat observations could separate explanations. Each of six matches must satisfy the absolute tolerance. |
| How do two replicas stay consistent? | Shared JWT settings and PostgreSQL journal. The versioned Redis key changes on commit. A cache outage adds SQL reads. Authoritative database failure must stop decisions. |
| How is UI state divided? | React Router owns dive/version, Context shares session operations, Redux holds preview exclusions. useRead polls live data and ignores superseded responses. |
| How do you verify a release? | Check the health revision, authenticated publication, exported journal and metrics. Read ops/drill.json for the failed configuration, prior image and restored publication. |

## Live change practice

Run npm.cmd run build first. In PowerShell, change only a copy of the manifest in memory. Compare a removed future hop to the unmodified campaign. Use the same method for a changed bonus or energy allowance.

    node -e "const {mission,advise}=require('./dist/ocean'); const {opening}=require('./dist/dive'); for(const remove of [null,'W6']){const m=structuredClone(mission);m.windows=m.windows.filter(w=>w.id!==remove);const r=advise(opening(m),m);console.log(remove,r.action,r.expected,r.trace)}"

For the maximum-size example run node scripts/maximum.cjs. For independent scientific verification run node scripts/science-check.cjs ops/janus-publication.json. Explain why all candidate locations must remain visible, including the two Mirror alternatives.

## Human review

An independent person should try the pending relay screen without coaching. Capture their actual observation and a change in issue 4. A successful automated test cannot establish whether a first-time operator understood the controls.
