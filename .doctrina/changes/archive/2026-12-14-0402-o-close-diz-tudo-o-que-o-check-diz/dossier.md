# Dossier — 0402-o-close-diz-tudo-o-que-o-check-diz

**The close names every blocker the check names** · lane product

**Why.** In the 0.28 x 0.29 comparison two agents ran the close, saw only "1 unchecked task", ticked it and met the coverage refusal that `change check` had listed; three were confused that `Implementation: partial — <why>` did not defer a criterion's proof; and the check's "ready to apply" above "fail 2 areas" read as a contradiction.

## What changed

- gates: When `doctrina close` stops before its apply at unchecked boxes, the system shall also name, under them, every refusal `change check` names after the boxes — coverage, Affects specs, docs and changelog — and write nothing.
- gates: The system shall say, where coverage would stop a close at a criterion the change writes, that only `Implementation: planned — <why>` defers its proof, and `partial` and `implemented` ask for it.
- gates: The system shall end the structure section of `change check` with a verdict that names itself the structure's and says the close's verdict follows.

## How it is known to work

- gates: a close stopped at an unchecked task also names the coverage refusal, the coverage message says only planned defers a proof, and the check's structure line says it is the structure's — `packages/doctrina-cli/test/o-close-diz-tudo-o-que-o-check-diz.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Close names every blocker, coverage and check wording | `node --test packages/doctrina-cli/test/o-close-diz-tudo-o-que-o-check-diz.test.js packages/doctrina-cli/test/o-check-diz-de-que-e-o-ok.test.js packages/doctrina-cli/test/o-check-pergunta-o-que-o-close-pergunta.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/close.js
- packages/doctrina-cli/src/lib/close-preflight.js
- packages/doctrina-cli/src/lib/actions.js
- packages/doctrina-cli/src/commands/analyze.js
- packages/doctrina-cli/test/o-close-diz-tudo-o-que-o-check-diz.test.js
- packages/doctrina-cli/test/o-check-diz-de-que-e-o-ok.test.js
- packages/doctrina-cli/test/integration.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
