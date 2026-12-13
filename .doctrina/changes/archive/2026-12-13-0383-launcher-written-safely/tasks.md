# Tasks — Change 0383-launcher-written-safely

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0383-launcher-written-safely` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Atomic launcher outside the project
  Files: packages/doctrina-cli/src/lib/agent-bridge.js, packages/doctrina-cli/test/o-lancador-e-escrito-com-cuidado.test.js
  Verify: node --test packages/doctrina-cli/test/o-lancador-e-escrito-com-cuidado.test.js packages/doctrina-cli/test/verify-roda-o-proprio-doctrina.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
