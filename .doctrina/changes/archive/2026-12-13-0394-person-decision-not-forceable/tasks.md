# Tasks — Change 0394-person-decision-not-forceable

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0394-person-decision-not-forceable` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] a gate for the person's decisions on every path
  Files: packages/doctrina-cli/src/lib/person-decisions.js, packages/doctrina-cli/src/lib/gates.js, packages/doctrina-cli/src/lib/risk-approval.js, packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/test/gate-parity.test.js
  Verify: node --test packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js packages/doctrina-cli/test/gate-parity.test.js
- [x] the ledger, the dossier and the hook tell it
  Files: packages/doctrina-cli/src/lib/dossier.js, packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js
  Verify: node --test packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js
- [x] document it
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, README.md, README.pt.md, CHANGELOG.md
  Verify: node scripts/check-docs.js
