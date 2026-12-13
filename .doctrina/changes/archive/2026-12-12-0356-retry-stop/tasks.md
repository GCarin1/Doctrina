# Tasks — Change 0356-retry-stop

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0356-retry-stop` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Count failures in a row and record decisions in the receipts
  Files: packages/doctrina-cli/src/lib/task-receipts.js
  Verify: node --test packages/doctrina-cli/test/a-terceira-falha-para-a-change.test.js
- [x] tick, check and close stop; change unblock runs only in a terminal
  Files: packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/src/lib/commands.js
  Verify: node --test packages/doctrina-cli/test/a-terceira-falha-para-a-change.test.js packages/doctrina-cli/test/o-pronto-tem-recibo.test.js
- [x] Docs, changelog and counts
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md, README.md, README.pt.md
  Verify: node scripts/check-docs.js
