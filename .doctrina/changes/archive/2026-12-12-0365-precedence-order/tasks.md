# Tasks — Change 0365-precedence-order

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0365-precedence-order` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] The order, in prime --rules and on every card
  Files: packages/doctrina-cli/src/lib/precedence.js, packages/doctrina-cli/src/lib/views.js, packages/doctrina-cli/src/lib/task-card.js, packages/doctrina-cli/test/a-precedencia-decide-o-conflito.test.js
  Verify: node --test packages/doctrina-cli/test/a-precedencia-decide-o-conflito.test.js
- [x] ADR, docs and changelog
  After: 1
  Files: .doctrina/decisions/**, docs/**, CHANGELOG.md, README.md, README.pt.md
  Verify: node scripts/check-docs.js
