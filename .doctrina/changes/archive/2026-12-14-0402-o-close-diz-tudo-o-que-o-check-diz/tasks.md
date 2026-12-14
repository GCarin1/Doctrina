# Tasks — Change 0402-o-close-diz-tudo-o-que-o-check-diz

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0402-o-close-diz-tudo-o-que-o-check-diz` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Close names every blocker, coverage and check wording
  Files: packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/src/lib/close-preflight.js, packages/doctrina-cli/src/lib/actions.js, packages/doctrina-cli/src/commands/analyze.js, packages/doctrina-cli/test/o-close-diz-tudo-o-que-o-check-diz.test.js, packages/doctrina-cli/test/o-check-diz-de-que-e-o-ok.test.js, packages/doctrina-cli/test/integration.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/o-close-diz-tudo-o-que-o-check-diz.test.js packages/doctrina-cli/test/o-check-diz-de-que-e-o-ok.test.js packages/doctrina-cli/test/o-check-pergunta-o-que-o-close-pergunta.test.js
