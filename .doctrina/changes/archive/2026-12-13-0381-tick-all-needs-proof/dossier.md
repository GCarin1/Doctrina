# Dossier — 0381-tick-all-needs-proof

**tick --all ticks only what a check proves** · lane product

**Why.** Dogfood 8, item 7. Four comparison runs and two dogfood runs read `check them off as they land, or in bulk: doctrina change tick <id> --all` in `change check` before any proof existed, and `--all` ticked tasks with no Verify line in silence; the warning came first at the check or the close. A stricter `--all` that skipped those tasks was tried and broke twenty-three tests that rely on it, so the tick says it instead, as it happens.

## What changed

- receipts: When doctrina change tick --all ticks a task whose card has no Verify line, it shall say so as it ticks, naming the task as ticked on the agent's word.
- receipts: If change check lists unchecked boxes, then it shall not suggest ticking them all at once.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Tick note and check hint | `node --test packages/doctrina-cli/test/o-tick-em-massa-avisa.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/test/o-tick-em-massa-avisa.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
