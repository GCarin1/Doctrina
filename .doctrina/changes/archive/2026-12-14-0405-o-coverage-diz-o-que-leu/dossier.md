# Dossier — 0405-o-coverage-diz-o-que-leu

**The coverage refusal says what Implementation it read** · lane product

**Why.** Re-running the contradictory-tests scenario on 0.29.1, a Haiku agent wrote a bare `Implementation: planned` in its new capability's delta and could not tell why the close still asked for "planned — <why>": the refusal never said what it had read.

## What changed

- gates: The system shall name, under a coverage refusal before the apply, what each refused spec's Implementation header reads once the change's deltas land, and say that a bare `planned` defers no proof.

## How it is known to work

- gates: the coverage refusal names the Implementation the spec reads and says a bare planned defers nothing — `packages/doctrina-cli/test/o-coverage-diz-o-que-leu.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Name the Implementation the refusal read | `node --test packages/doctrina-cli/test/o-coverage-diz-o-que-leu.test.js packages/doctrina-cli/test/o-close-diz-tudo-o-que-o-check-diz.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/close-preflight.js
- packages/doctrina-cli/test/o-coverage-diz-o-que-leu.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
