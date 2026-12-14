# Tasks — Change 0401-a-chave-do-pedido-nao-vai-para-a-change

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0401-a-chave-do-pedido-nao-vai-para-a-change` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Redact the request's credential in work
  Files: packages/doctrina-cli/src/commands/work.js, packages/doctrina-cli/src/lib/lexicon.js, packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/test/a-chave-do-pedido-nao-vai-para-a-change.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/a-chave-do-pedido-nao-vai-para-a-change.test.js packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js
