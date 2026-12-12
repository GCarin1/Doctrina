# Tasks — Change 0367-recurring-failures

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0367-recurring-failures` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] The failure log, signatures and settlements
  Files: packages/doctrina-cli/src/lib/failure-log.js, packages/doctrina-cli/test/a-falha-recorrente-vira-trava.test.js
  Verify: node --test packages/doctrina-cli/test/a-falha-recorrente-vira-trava.test.js
- [x] tick and close log; next names; metrics --failures settles
  After: 1
  Files: packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/src/lib/actions.js, packages/doctrina-cli/src/commands/metrics.js
  Verify: node --test packages/doctrina-cli/test/a-falha-recorrente-vira-trava.test.js packages/doctrina-cli/test/o-pronto-tem-recibo.test.js
- [x] Docs and changelog
  After: 1
  Files: docs/**, CHANGELOG.md
  Verify: node scripts/check-docs.js
