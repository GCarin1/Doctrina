# Tasks — Change 0385-docs-gate-names-the-file

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0385-docs-gate-names-the-file` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] The remedy
  Files: packages/doctrina-cli/src/lib/docs-impact.js, packages/doctrina-cli/test/o-gate-de-docs-nomeia-o-arquivo.test.js
  Verify: node --test packages/doctrina-cli/test/o-gate-de-docs-nomeia-o-arquivo.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
