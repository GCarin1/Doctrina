# Tasks — Change 0406-a-change-nasce-preenchida

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0406-a-change-nasce-preenchida` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Fill on open, empty tasks fail, CRLF kept
  Files: packages/doctrina-cli/src/commands/work.js, packages/doctrina-cli/src/lib/change-ops.js, packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/lib/analysis.js, packages/doctrina-cli/test/a-change-nasce-preenchida.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/a-change-nasce-preenchida.test.js
