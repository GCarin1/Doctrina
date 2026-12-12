# Dossier — 0370-card-levels

**Cards carry a level and a recommended model; metrics learns which level suffices** · lane runtime

**Why.** The model was chosen per role in a workspace, so a trivial task and a hard one went to the same executor. Fixed tables of which model fits what age with every release; this project's own receipts say which level suffices for which work, once there are enough of them.

## What changed

- receipts: When a task card declares `Level: light | standard | strong`, the system shall show on the card the model .doctrina/config.json "levels" names for it, record the level in the task's receipt, and at the second failure in a row of its Verify recommend one level up, once; `doctrina metrics --levels` shall report the first-try rate per level from the receipts and suggest moving a level only for a group of 20 tasks or more, naming how many.

## How it is known to work

- receipts: A card shows its level's model and levels is a known config key; the second failure recommends one level up and neither the first nor the third does; the receipt keeps the level and metrics --levels gives the rate with no suggestion under 20 tasks; over 20 tasks, easy work suggests a level down and hard work a level up — `packages/doctrina-cli/test/o-cartao-recomenda-o-modelo.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Levels, the card line and the advice at the second failure | `node --test packages/doctrina-cli/test/o-cartao-recomenda-o-modelo.test.js` | 1 |
| 2. metrics --levels | `node --test packages/doctrina-cli/test/o-cartao-recomenda-o-modelo.test.js` | 1 |
| 3. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/card-levels.js
- packages/doctrina-cli/src/lib/task-card.js
- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/src/lib/task-receipts.js
- packages/doctrina-cli/src/lib/config.js
- packages/doctrina-cli/test/o-cartao-recomenda-o-modelo.test.js
- packages/doctrina-cli/src/commands/metrics.js
- docs/**
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
