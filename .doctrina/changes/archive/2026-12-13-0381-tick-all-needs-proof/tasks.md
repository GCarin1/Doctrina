# Tasks — Change 0381-tick-all-needs-proof

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0381-tick-all-needs-proof` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Tick note and check hint
  Files: packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/test/o-tick-em-massa-avisa.test.js
  Verify: node --test packages/doctrina-cli/test/o-tick-em-massa-avisa.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
