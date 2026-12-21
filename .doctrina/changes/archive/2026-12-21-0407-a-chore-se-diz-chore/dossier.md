# Dossier — 0407-a-chore-se-diz-chore

**A chore's lane says chore first** · lane product

**Why.** Field report on 0.29.1 (2026-12-18): `work --chore` wrote "Lane: product (confident; signals: documentar) — opened as chore", which read as a contradiction; the index, the dossier and the cost ledger read the first word and counted the chore as product.

## What changed

- authoring: The system shall record a change opened in a lane other than the classifier's as that lane first, followed by what the classifier read, so a reader of the header's first word counts the change in the lane it was opened in.

## How it is known to work

- authoring: a chore's Lane header leads with chore, keeps the classifier's verdict, and no delta is written — `packages/doctrina-cli/test/a-chore-se-diz-chore.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Lane header leads with the lane opened | `node --test packages/doctrina-cli/test/lane-record.test.js packages/doctrina-cli/test/a-chore-se-diz-chore.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/work.js
- .doctrina/config.json
- docs/en/workflow.md
- docs/pt/workflow.md
- packages/doctrina-cli/src/lib/views.js
- packages/doctrina-cli/test/lane-record.test.js
- packages/doctrina-cli/test/a-chore-se-diz-chore.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
