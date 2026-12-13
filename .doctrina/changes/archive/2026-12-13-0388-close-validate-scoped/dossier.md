# Dossier — 0388-close-validate-scoped

**The close's validate says the other specs' warnings in one line** · lane product

**Why.** Dogfood 8, item 15. Ten comparison runs ended their close on `warn: .doctrina/specs/carrinho/spec.md: acceptance criterion #1 is still the scaffold's placeholder` for a spec their change never touched, and read it as something their change left undone. The close already scopes coverage and verify to the change; its last validate listed the whole tree.

## What changed

- gates: When doctrina close runs its validate step, it shall print the warnings of the specs the change touches and count the warnings of other specs in one line.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Scoped warnings in the close | `node --test packages/doctrina-cli/test/o-validate-do-close-separa-o-alheio.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/validate.js
- packages/doctrina-cli/src/commands/close.js
- packages/doctrina-cli/test/o-validate-do-close-separa-o-alheio.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
