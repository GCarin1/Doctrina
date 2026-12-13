# Dossier — 0383-launcher-written-safely

**The console launcher is written safely** · lane product

**Why.** Dogfood 8, item 10, and the close of change 0382. A dogfood run found `console-bin/<hash>/doctrina`, with this machine's paths in it, inside its project: its DOCTRINA_HOME pointed there, and the secret scan reported the path. Then this repository's own close failed once: verify starts its test processes in parallel, each rewrote the launcher, and a `doctor` test read it half-written as an install of unknown version.

## What changed

- console: When verify or the console writes the launcher of its own CLI, it shall write it only when its content differs, through a temporary file renamed into place.
- console: If DOCTRINA_HOME lies inside the project the command runs in, then the launcher shall not be written inside the project.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Atomic launcher outside the project | `node --test packages/doctrina-cli/test/o-lancador-e-escrito-com-cuidado.test.js packages/doctrina-cli/test/verify-roda-o-proprio-doctrina.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/agent-bridge.js
- packages/doctrina-cli/test/o-lancador-e-escrito-com-cuidado.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
