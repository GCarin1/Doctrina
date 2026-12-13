# Tasks — Change 0370-card-levels

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0370-card-levels` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Levels, the card line and the advice at the second failure
  Files: packages/doctrina-cli/src/lib/card-levels.js, packages/doctrina-cli/src/lib/task-card.js, packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/lib/task-receipts.js, packages/doctrina-cli/src/lib/config.js, packages/doctrina-cli/test/o-cartao-recomenda-o-modelo.test.js
  Verify: node --test packages/doctrina-cli/test/o-cartao-recomenda-o-modelo.test.js
- [x] metrics --levels
  After: 1
  Files: packages/doctrina-cli/src/commands/metrics.js
  Verify: node --test packages/doctrina-cli/test/o-cartao-recomenda-o-modelo.test.js
- [x] Docs and changelog
  After: 1
  Files: docs/**, CHANGELOG.md
  Verify: node scripts/check-docs.js
