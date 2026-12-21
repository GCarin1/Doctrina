# Dossier — 0411-release-0-29-3

**release 0.29.3** · lane chore

**Why.** The person asked for 0.29.3 once the Copilot lockout was fixed: change 0410 makes a hook that cannot run doctrina ask instead of letting Copilot deny every tool, and the guard read Copilot's view of .env.

## What changed

- no spec requirement changed

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Stamp 0.29.3 | `node scripts/release.mjs --check` | 1 |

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
