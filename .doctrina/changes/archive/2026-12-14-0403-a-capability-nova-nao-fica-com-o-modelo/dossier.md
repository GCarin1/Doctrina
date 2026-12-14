# Dossier — 0403-a-capability-nova-nao-fica-com-o-modelo

**A new capability does not keep the template's placeholders** · lane product

**Why.** In the 0.28 x 0.29 comparison `change delta` on a new capability kept the spec template's Realizes (`<product.md success-criteria anchors…>`) and empty Purpose without a word; two agents found them by reading the file, and one hand-edited the delta.

## What changed

- spec-deltas: When `change delta` writes a new capability's ADDED delta whose Realizes header or Purpose section is still the spec template's, the system shall name each with the `--op` that replaces it, and `change check` and the close shall refuse the change until it is replaced.

## How it is known to work

- spec-deltas: a new capability's template Realizes and Purpose are named on write and refused by change check until replaced — `packages/doctrina-cli/test/a-capability-nova-nao-fica-com-o-modelo.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Name and refuse template leftovers in a new capability | `node --test packages/doctrina-cli/test/a-capability-nova-nao-fica-com-o-modelo.test.js packages/doctrina-cli/test/a-capability-nova-nasce-na-change.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/spec-ops.js
- packages/doctrina-cli/src/lib/change-ops.js
- packages/doctrina-cli/src/lib/analysis.js
- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/test/a-capability-nova-nao-fica-com-o-modelo.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
