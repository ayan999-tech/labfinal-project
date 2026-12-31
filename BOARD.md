# Nereid · release board

[Open the GitHub issues](https://github.com/ayan999-tech/labfinal-project/issues) · Owner for all items is @ayan999-tech. Review branch is release/final-verification.

| Awaiting independent input | In review | Verified locally |
| --- | --- | --- |
| [#4 Relay usability](https://github.com/ayan999-tech/labfinal-project/issues/4) | [#3 Release controls](https://github.com/ayan999-tech/labfinal-project/issues/3) | [#1 Recovery](https://github.com/ayan999-tech/labfinal-project/issues/1) |
| | | [#2 Maximum campaign](https://github.com/ayan999-tech/labfinal-project/issues/2) |

The linked issues specify the user outcomes, dependencies and acceptance criteria. Local tests establish technical behavior. A second person must review the changes and supply a real usability observation. Close the release item after CI, review, promotion and health verification.

## Release gates

1. Verify formatting, TypeScript, build, unit tests, replay, both scientific checks, 12-window benchmark, npm audit and Trivy. A high or critical finding fails verification. Browser and load tests exercise the image under Compose. Machine-readable results upload even on verification failure.
2. After review and merge, manually dispatch Mission from main to publish the same tested archive to GHCR. The digest passes unchanged into the two deployment jobs.
3. Provision two isolated, ephemeral Linux runners with labels nereid and staging or mission. Use Docker Compose, jq, curl, a scoped registry read identity and a distinct private RELEASE_DIR containing .env on each runner. Set the corresponding environment variable RELEASE_DIR in GitHub and repository variable ENABLE_RELEASE=yes only when ready. Never expose trusted deployment runners to untrusted pull-request jobs.
4. Repository owner approval is required separately for staging and mission, on main only. The release script checks the revision and authenticated rehearsal and restores the previous digest and revision on failure. Local evidence is in ops/drill.json. Hosted approvals and registry release require an actual authorized run.

## Independent usability protocol

Give a separate observer a 390 px relay session with a pending transmission. Ask them to identify the packet, report the supplied result and find the pre-receipt history. Do not coach. Record the first hesitation or error, change motivated by it and retest outcome in issue 4. Exclude identities and credentials. Automated browser sessions cannot supply independent human evidence.
