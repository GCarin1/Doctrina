# Tasks — Change 0357-guard-holds

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0357-guard-holds` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Control zone asks; shell words read as the shell would; strict mode; the denial log
  Files: packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/src/commands/guard.js
  Verify: node --test packages/doctrina-cli/test/o-guarda-nao-se-deixa-desligar.test.js packages/doctrina-cli/test/o-guarda-barra-segredo-e-zona.test.js packages/doctrina-cli/test/o-guarda-nao-tem-porta-dos-fundos.test.js
- [x] A guard suite kind in eval and the repository's attack suite
  Files: packages/doctrina-cli/src/lib/eval-model.js, packages/doctrina-cli/src/commands/eval.js, .doctrina/evals/guard-attacks.json
  Verify: node packages/doctrina-cli/src/index.js eval guard-attacks
- [x] SECURITY.md, docs, changelog and counts
  Files: SECURITY.md, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node scripts/check-docs.js
