# Dossier — 0415-release-0-29-5

**release 0.29.5** · lane chore

**Why.** The person asked for 0.29.5: change 0414 stops `coverage` from refusing .NET tests named `*Tests.cs`.

## What changed

- no spec requirement changed

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Stamp 0.29.5 | `node scripts/release.mjs --check` | 1 |

## Scope

- packages/doctrina-cli/package.json
- package-lock.json
- CHANGELOG.md
- AGENTS.md
- README.md
- README.pt.md
- packages/doctrina-cli/README.md
- .doctrina/index.json
- examples
- packages/doctrina-cli/src/lib/commands.js

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
