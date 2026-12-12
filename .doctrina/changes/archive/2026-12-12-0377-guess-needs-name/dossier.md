# Dossier — 0377-guess-needs-name

**A guessed delta needs the capability named** · lane product

**Why.** Dogfood 8, item 1. In the comparison runs ten of twelve requests for a new capability — a payment function, a price parser — were ranked into the cart spec they shared two to four words with, and `work` prefilled a MODIFIED delta there. Every agent then had to delete the folder by hand and fix the Affects header. A guess is worth writing when the request names the capability; shared vocabulary alone is not that.

## What changed

- authoring: If no ranked capability is named in the request and none shares at least half of the request's terms, then doctrina work shall not write a guessed delta and shall say that none is named.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Named rule in the ranking and work | `node --test packages/doctrina-cli/test/o-palpite-precisa-do-nome.test.js packages/doctrina-cli/test/scaffolded-delta.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/work-model.js
- packages/doctrina-cli/src/commands/work.js
- packages/doctrina-cli/test/o-palpite-precisa-do-nome.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
