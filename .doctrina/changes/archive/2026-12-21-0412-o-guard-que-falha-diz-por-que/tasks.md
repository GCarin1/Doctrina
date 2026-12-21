# Tasks — Change 0412-o-guard-que-falha-diz-por-que

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0412-o-guard-que-falha-diz-por-que` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Hook answers on a throw; doctor shows its error
  Files: packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/src/lib/guard-probe.js, packages/doctrina-cli/test/o-guard-que-falha-diz-por-que.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/o-guard-que-falha-diz-por-que.test.js packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js
