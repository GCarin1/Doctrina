# Tasks — Change 0395-risk-does-not-go-down-by-itself

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0395-risk-does-not-go-down-by-itself` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] a risk does not go down by itself
  Files: packages/doctrina-cli/src/lib/risk-approval.js, packages/doctrina-cli/src/commands/spec.js, packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/test/o-risco-nao-desce-sozinho.test.js
  Verify: node --test packages/doctrina-cli/test/o-risco-nao-desce-sozinho.test.js packages/doctrina-cli/test/o-risco-alto-pede-aprovacao.test.js
- [x] document it
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node scripts/check-docs.js
