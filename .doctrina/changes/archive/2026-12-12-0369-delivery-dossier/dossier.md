# Dossier — 0369-delivery-dossier

**The close writes a dossier: what changed, who authorised it and how it is known to work** · lane product

**Why.** A reviewer asks what changed, who authorised it and how it is known to work, and had to rebuild the answer from the conversation with the agent. By the time a change closes, every part of the answer is already recorded; it only has to be put in one place.

## What changed

- receipts: When `doctrina close` archives a change, the system shall write dossier.md and dossier.json beside the archived change, gathered from what it recorded — the requirements its deltas add, each proven criterion and its cited test, how each task was proven, the scope with each exception and its reason, the approval, each stop lifted and its reason, and the cost or not measured — and `doctrina delivery status` shall name each archived change's dossier.

## How it is known to work

- receipts: A closed change's archive holds dossier.md with its why, requirement, proven criterion and test, task and command, scope and cost not measured, and dossier.json with the proof; a change with an approval, a lifted stop, a scope exception and a manual declaration names each in its dossier — `packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. The dossier, written by the close | `node --test packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js` | 1 |
| 2. delivery status names the dossiers | `node --test packages/doctrina-cli/test/a-entrega-atravessa-repositorios.test.js` | 1 |
| 3. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/dossier.js
- packages/doctrina-cli/src/commands/close.js
- packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js
- packages/doctrina-cli/src/commands/delivery.js
- docs/**
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
