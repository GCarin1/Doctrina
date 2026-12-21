# Dossier — 0409-release-0-29-2

**release 0.29.2** · lane chore

**Why.** The person asked for 0.29.2 only with no addition: the 2026-12-18 field report's fixes (empty tasks.md, CRLF in change fill, the chore's lane, the quiet plan line), with work's new flags taken out by 0408.

## What changed

- no spec requirement changed

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Stamp 0.29.2 | `node scripts/release.mjs --check` | 1 |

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
