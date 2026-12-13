# Tasks — Change 0392-workspace-docs-archive-deliveries

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0392-workspace-docs-archive-deliveries` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Archive and deliveries in --docs
  Files: packages/doctrina-cli/src/lib/workspace.js, packages/doctrina-cli/src/commands/workspace.js, packages/doctrina-cli/test/o-orquestrador-ve-os-cartoes.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/o-orquestrador-ve-os-cartoes.test.js
