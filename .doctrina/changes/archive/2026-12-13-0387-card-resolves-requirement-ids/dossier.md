# Dossier — 0387-card-resolves-requirement-ids

**The card resolves the requirement ids it names** · lane product

**Why.** Dogfood 8, item 13. The workspace run's card said `Requirement: carrinho-total-R2`, and the spec slice printed under it lists requirements as bullets without ids; the executor could not tell which line it was implementing.

## What changed

- workspace: When a task card's lines name requirement or criterion ids, the card shall print each id's text, read from the spec as the change leaves it, and say when an id resolves to nothing.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Resolve ids on the card | `node --test packages/doctrina-cli/test/o-cartao-resolve-os-ids.test.js packages/doctrina-cli/test/comment-is-not-content.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/task-card.js
- packages/doctrina-cli/src/lib/requirements.js
- packages/doctrina-cli/src/commands/show.js
- packages/doctrina-cli/test/o-cartao-resolve-os-ids.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
