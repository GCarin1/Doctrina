# Dossier — 0404-release-0-29-1

**release 0.29.1** · lane product

**Why.** The person asked for 0.29.1 once every finding of the 0.28 x 0.29 comparison was fixed: changes 0400 to 0403 fix them, and CI's five-minute file timeout stops a slow Windows runner failing a file that does not hang.

## What changed

- no spec requirement changed

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Stamp 0.29.1 | `node scripts/release.mjs --check` | 1 |

## Scope

- packages/doctrina-cli/package.json
- package-lock.json
- CHANGELOG.md
- AGENTS.md
- README.md
- packages/doctrina-cli/README.md
- docs
- SECURITY.md
- .doctrina/index.json
- examples
- packages/doctrina-cli/src/lib/commands.js

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
