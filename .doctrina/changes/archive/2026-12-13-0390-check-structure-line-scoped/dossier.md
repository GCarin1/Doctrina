# Dossier — 0390-check-structure-line-scoped

**The check's structure verdict says it is only the structure** · lane product

**Why.** Dogfood 8, item 20. Three comparison runs read `ok ready to apply` under the structure section and `fail 2 areas would block the close` at the end of the same `change check`, and reported it as contradictory advice. Both were true: the first is the structure's verdict only.

## What changed

- gates: When change check finds the structure ready, it shall say that the verdict is the structure's and that the areas the close asks follow.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Scoped structure verdict | `node --test packages/doctrina-cli/test/o-check-diz-de-que-e-o-ok.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/analyze.js
- packages/doctrina-cli/test/o-check-diz-de-que-e-o-ok.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
