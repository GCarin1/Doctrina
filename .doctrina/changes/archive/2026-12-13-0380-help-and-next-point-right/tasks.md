# Tasks — Change 0380-help-and-next-point-right

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0380-help-and-next-point-right` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Subcommand help and the apply's next step
  Files: packages/doctrina-cli/src/index.js, packages/doctrina-cli/src/lib/help-text.js, packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/test/a-ajuda-do-subcomando.test.js
  Verify: node --test packages/doctrina-cli/test/a-ajuda-do-subcomando.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
