# Tasks — Change 0375-close-claims-proof

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0375-close-claims-proof` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] proofTally and the closing line
  Files: packages/doctrina-cli/src/lib/coverage-model.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/test/o-fechamento-conta-a-prova.test.js
  Verify: node --test packages/doctrina-cli/test/o-fechamento-conta-a-prova.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
