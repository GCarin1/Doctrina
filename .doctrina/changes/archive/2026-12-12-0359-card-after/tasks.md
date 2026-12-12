# Tasks — Change 0359-card-after

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0359-card-after` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] After: parsing, release and cycle detection
  Files: packages/doctrina-cli/src/lib/task-card.js, packages/doctrina-cli/test/o-cartao-espera-o-anterior.test.js
  Verify: node --test packages/doctrina-cli/test/o-cartao-espera-o-anterior.test.js
- [x] card, tick, next and validate honour the order
  Files: packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/lib/actions.js, packages/doctrina-cli/src/lib/validation-model.js
  After: 1
  Verify: node --test packages/doctrina-cli/test/o-cartao-espera-o-anterior.test.js packages/doctrina-cli/test/a-entrega-atravessa-repositorios.test.js
- [x] Docs and changelog
  Files: docs/**, CHANGELOG.md
  After: 2
  Verify: node scripts/check-docs.js
