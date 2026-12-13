# Tasks — Change 0382-affects-by-command

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0382-affects-by-command` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] fill --affects and the refusal
  Files: packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/lib/close-preflight.js, packages/doctrina-cli/test/o-affects-tem-comando.test.js, packages/doctrina-cli/test/o-preflight-ve-o-que-o-adversario-via.test.js
  Verify: node --test packages/doctrina-cli/test/o-affects-tem-comando.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
