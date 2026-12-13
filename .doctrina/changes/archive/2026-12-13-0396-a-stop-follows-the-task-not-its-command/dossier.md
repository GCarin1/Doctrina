# Dossier — 0396-a-stop-follows-the-task-not-its-command

**A stop follows the task, not its command** · lane product

**Why.** The third failure stops a change so that a person looks before more tokens go into the same wall. The count was kept per command, and the command sits in a file the agent edits: a scratch run failed twice, changed the `Verify:` line, and had a fresh count. The stop was reachable only by an agent that kept the line as it was, and nothing on the record showed that a check had been rewritten until it passed.

## What changed

- no spec requirement changed

## How it is known to work

- receipts: Two failures print both attempts and the advice; the third stops the tick, check names the stop and the close refuses even a task ticked by hand; another command, a declaration, another text, position or a removed card lifts nothing, a decision and a pass start the count again; unblock with no terminal exits 3 recording nothing and without a reason exits 2, and in a terminal (linux, through script) the next tick runs — `packages/doctrina-cli/test/a-terceira-falha-para-a-change.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. count per task and refuse the tick of a stopped one | `node --test packages/doctrina-cli/test/a-terceira-falha-para-a-change.test.js` | 1 |
| 2. the dossier shows the changed command | `node --test packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js && node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/task-receipts.js
- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/test/a-terceira-falha-para-a-change.test.js
- packages/doctrina-cli/src/lib/dossier.js
- packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
