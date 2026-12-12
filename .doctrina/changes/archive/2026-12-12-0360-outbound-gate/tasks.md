# Tasks — Change 0360-outbound-gate

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0360-outbound-gate` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] The exit gate in the hook
  Files: packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/src/commands/guard.js, packages/doctrina-cli/test/nada-sai-sem-estar-verde.test.js
  Verify: node --test packages/doctrina-cli/test/nada-sai-sem-estar-verde.test.js packages/doctrina-cli/test/o-guarda-nao-se-deixa-desligar.test.js
- [x] Docs and changelog
  Files: docs/**, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
