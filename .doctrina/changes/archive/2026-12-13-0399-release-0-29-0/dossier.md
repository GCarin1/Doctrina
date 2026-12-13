# Dossier — 0399-release-0-29-0

**release 0.29.0** · lane product

**Why.** The 0.28.0 on npm has no guard, and this branch carried the same number: a hook written here ran a CLI that could not answer it, and no version told the two apart. The number moves before the hook is handed out.

## What changed

- no spec requirement changed

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. stamp 0.29.0 and write its changelogs | `node scripts/release.mjs --check` | 1 |

## Scope

- packages/doctrina-cli/package.json
- package-lock.json
- CHANGELOG.md
- AGENTS.md
- README.md
- README.pt.md
- packages/doctrina-cli/README.md
- SECURITY.md
- examples
- packages/doctrina-cli/src/lib/commands.js

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
