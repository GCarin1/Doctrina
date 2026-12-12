# Tasks — Change 0369-delivery-dossier

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0369-delivery-dossier` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] The dossier, written by the close
  Files: packages/doctrina-cli/src/lib/dossier.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js
  Verify: node --test packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js
- [x] delivery status names the dossiers
  After: 1
  Files: packages/doctrina-cli/src/commands/delivery.js
  Verify: node --test packages/doctrina-cli/test/a-entrega-atravessa-repositorios.test.js
- [x] Docs and changelog
  After: 1
  Files: docs/**, CHANGELOG.md
  Verify: node scripts/check-docs.js
