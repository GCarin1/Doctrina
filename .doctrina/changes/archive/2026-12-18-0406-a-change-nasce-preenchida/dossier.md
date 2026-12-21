# Dossier — 0406-a-change-nasce-preenchida

**A change is filled as it is opened** · lane product

**Why.** Field report on 0.29.1 (2026-12-18, eight changes in a row): `work` left an empty What and three empty boxes, nothing said so until a `change check` someone had to remember (a change sat hollow for hours), an emptied tasks.md read "no unchecked tasks (already done?)", and edits in a CRLF repository came back LF.

## What changed

- authoring: When `doctrina work` is given `--what`, `--scope` or `--task`, the system shall write the proposal's What and Scope boundaries and the tasks as `change fill` does, in the same run that opens the change; without them, `--quiet` shall say the plan is still the scaffold's and name the command that writes it.
- authoring: The system shall keep the line ending of a proposal or tasks file that `change fill` writes.
- gates: The system shall fail `change check` and the close on a `tasks.md` that lists no task, naming `change fill --task`, instead of reading it as finished.

## How it is known to work

- authoring: work --what --task writes the plan as it opens; the quiet line names the missing plan; change fill keeps CRLF — `packages/doctrina-cli/test/a-change-nasce-preenchida.test.js`
- gates: an empty tasks.md fails change check and is not called done — `packages/doctrina-cli/test/a-change-nasce-preenchida.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Fill on open, empty tasks fail, CRLF kept | `node --test packages/doctrina-cli/test/a-change-nasce-preenchida.test.js` | 2 |

## Scope

- packages/doctrina-cli/src/commands/work.js
- packages/doctrina-cli/src/lib/change-ops.js
- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/src/lib/analysis.js
- packages/doctrina-cli/test/a-change-nasce-preenchida.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
