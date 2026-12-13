# Tasks — Change 0397-the-guard-reads-the-line-as-the-shell-does

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0397-the-guard-reads-the-line-as-the-shell-does` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] read the line and decide from it
  Files: packages/doctrina-cli/src/lib/shell-line.js, packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/test/o-guarda-le-a-linha-como-o-shell.test.js
  Verify: node --test packages/doctrina-cli/test/o-guarda-le-a-linha-como-o-shell.test.js packages/doctrina-cli/test/o-guarda-barra-segredo-e-zona.test.js packages/doctrina-cli/test/o-guarda-nao-se-deixa-desligar.test.js packages/doctrina-cli/test/nada-sai-sem-estar-verde.test.js
- [x] the attack suite holds every case
  Files: .doctrina/evals/guard-attacks.json
  Verify: node packages/doctrina-cli/src/index.js eval
- [x] document it
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node scripts/check-docs.js
