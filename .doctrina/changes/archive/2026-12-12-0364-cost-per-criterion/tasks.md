# Tasks — Change 0364-cost-per-criterion

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0364-cost-per-criterion` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] The ledger, the session reader and the report
  Files: packages/doctrina-cli/src/lib/cost-ledger.js, packages/doctrina-cli/src/commands/metrics.js, packages/doctrina-cli/src/lib/task-receipts.js, packages/doctrina-cli/src/lib/config.js, packages/doctrina-cli/test/o-custo-e-por-criterio-provado.test.js
  Verify: node --test packages/doctrina-cli/test/o-custo-e-por-criterio-provado.test.js
- [x] The console records its agent results
  After: 1
  Files: packages/doctrina-cli/src/lib/agent-bridge.js, packages/doctrina-cli/src/commands/ui.js
  Verify: node --test packages/doctrina-cli/test/o-custo-e-por-criterio-provado.test.js
- [x] ADR, SECURITY.md, docs and changelog
  After: 1
  Files: .doctrina/decisions/**, SECURITY.md, docs/**, CHANGELOG.md, README.md, README.pt.md
  Verify: node scripts/check-docs.js
