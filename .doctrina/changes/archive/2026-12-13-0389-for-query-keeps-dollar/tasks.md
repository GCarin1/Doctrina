# Tasks — Change 0389-for-query-keeps-dollar

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0389-for-query-keeps-dollar` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Quote instead of strip
  Files: packages/doctrina-cli/src/commands/work.js, packages/doctrina-cli/src/lib/views.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, .doctrina/templates/playbooks/work.md.template, packages/doctrina-cli/templates/playbooks/work.md.template, .doctrina/templates/README.md, packages/doctrina-cli/templates/README.md, packages/doctrina-cli/test/o-comando-sugerido-guarda-o-cifrao.test.js, packages/doctrina-cli/test/o-prime-entrega-o-comando-de-leitura.test.js, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/o-comando-sugerido-guarda-o-cifrao.test.js packages/doctrina-cli/test/o-prime-entrega-o-comando-de-leitura.test.js packages/doctrina-cli/test/playbooks.test.js
