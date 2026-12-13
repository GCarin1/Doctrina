# Tasks — Change 0396-a-stop-follows-the-task-not-its-command

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0396-a-stop-follows-the-task-not-its-command` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] count per task and refuse the tick of a stopped one
  Files: packages/doctrina-cli/src/lib/task-receipts.js, packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/test/a-terceira-falha-para-a-change.test.js
  Verify: node --test packages/doctrina-cli/test/a-terceira-falha-para-a-change.test.js
- [x] the dossier shows the changed command
  Files: packages/doctrina-cli/src/lib/dossier.js, packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js && node scripts/check-docs.js
