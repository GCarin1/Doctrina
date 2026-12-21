# Dossier — 0408-o-work-volta-sem-flags-novas

**work drops its new flags for a patch release** · lane product

**Why.** The person chose a 0.29.2 with no addition. Change 0406 gave `doctrina work` three new flags (--what, --scope, --task); they leave until a minor release, and what fixes the report stays: --quiet says the plan is still the scaffold's and names `change fill`.

## What changed

- no spec requirement changed

## How it is known to work

- authoring: work --quiet names the missing plan and its change fill, work takes no --what, and change fill keeps CRLF — `packages/doctrina-cli/test/a-change-nasce-preenchida.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Drop the flags from work | `node --test packages/doctrina-cli/test/a-change-nasce-preenchida.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/work.js
- packages/doctrina-cli/test/a-change-nasce-preenchida.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
