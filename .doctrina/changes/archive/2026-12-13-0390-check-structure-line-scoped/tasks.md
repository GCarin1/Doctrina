# Tasks — Change 0390-check-structure-line-scoped

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0390-check-structure-line-scoped` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Scoped structure verdict
  Files: packages/doctrina-cli/src/commands/analyze.js, packages/doctrina-cli/test/o-check-diz-de-que-e-o-ok.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/o-check-diz-de-que-e-o-ok.test.js
