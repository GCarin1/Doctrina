# Dossier — 0413-release-0-29-4

**release 0.29.4** · lane chore

**Why.** The person asked for 0.29.4: change 0412 stops a guard hook that throws from exiting 1 (an errored hook Copilot answers by denying the call) and makes doctor show the hook's own error.

## What changed

- no spec requirement changed

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Stamp 0.29.4 | `node scripts/release.mjs --check` | 1 |

## Scope

- packages/doctrina-cli/package.json
- package-lock.json
- CHANGELOG.md
- AGENTS.md
- README.md
- README.pt.md
- packages/doctrina-cli/README.md
- SECURITY.md
- .doctrina/index.json
- examples
- packages/doctrina-cli/src/lib/commands.js

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
