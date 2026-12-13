# Dossier — 0375-close-claims-proof

**The closing line counts the proven criteria** · lane product

**Why.** Dogfood 8, item 3. A Haiku run on a project with no code read `closed — verified, archived and validated` and `coverage passed` while all three criteria its change wrote were deferred. The word named a step that ran; a reader took it for proof. The closing line is the sentence a person reads before approving.

## What changed

- gates: When doctrina close finishes a change that writes acceptance criteria, its closing line shall say how many of those criteria are proven and how many are deferred.
- gates: If the coverage the close ran passed with a criterion this change writes unproven, then the box the close ticks shall not read as coverage passed alone.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. proofTally and the closing line | `node --test packages/doctrina-cli/test/o-fechamento-conta-a-prova.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/coverage-model.js
- packages/doctrina-cli/src/commands/close.js
- packages/doctrina-cli/test/o-fechamento-conta-a-prova.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
