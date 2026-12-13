# Tasks — Change 0355-task-receipts

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0355-task-receipts` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Receipts: read the Verify line, run it bounded, write and seal the receipt
  Files: packages/doctrina-cli/src/lib/task-receipts.js
  Verify: node --test packages/doctrina-cli/test/o-pronto-tem-recibo.test.js
- [x] tick runs the Verify and ticks on a pass; check previews; close re-checks before the apply
  Files: packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/src/lib/task-card.js
  Verify: node --test packages/doctrina-cli/test/o-pronto-tem-recibo.test.js packages/doctrina-cli/test/a-entrega-atravessa-repositorios.test.js
- [x] ADR 0043 and SECURITY.md name tasks.md as executable configuration
  Files: .doctrina/decisions/0043-change-tick-runs-the-verify-command-a-task-card-declares.md, SECURITY.md
  Verify: manual — read SECURITY.md: five kinds of process, tasks.md under the trust boundary
