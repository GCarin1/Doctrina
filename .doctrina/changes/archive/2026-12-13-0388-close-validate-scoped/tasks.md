# Tasks — Change 0388-close-validate-scoped

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0388-close-validate-scoped` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Scoped warnings in the close
  Files: packages/doctrina-cli/src/commands/validate.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/test/o-validate-do-close-separa-o-alheio.test.js
  Verify: node --test packages/doctrina-cli/test/o-validate-do-close-separa-o-alheio.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
