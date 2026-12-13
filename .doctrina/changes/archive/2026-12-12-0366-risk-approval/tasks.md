# Tasks — Change 0366-risk-approval

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0366-risk-approval` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Risk header, plan fingerprint and approval
  Files: packages/doctrina-cli/src/lib/risk-approval.js, packages/doctrina-cli/src/commands/spec.js, packages/doctrina-cli/src/lib/spec-ops.js, packages/doctrina-cli/src/lib/validation-model.js, packages/doctrina-cli/test/o-risco-alto-pede-aprovacao.test.js
  Verify: node --test packages/doctrina-cli/test/o-risco-alto-pede-aprovacao.test.js
- [x] change approve; tick, check, close and the hook enforce it
  After: 1
  Files: packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/src/lib/commands.js, .doctrina/evals/guard-attacks.json
  Verify: node --test packages/doctrina-cli/test/o-risco-alto-pede-aprovacao.test.js packages/doctrina-cli/test/o-guarda-nao-se-deixa-desligar.test.js
- [x] Bootstrap playbook, docs, counts and the surface block
  After: 1
  Files: .doctrina/templates/**, packages/doctrina-cli/test/fixtures/**, packages/doctrina-cli/test/deprecation.test.js, docs/**, CHANGELOG.md, README.md, README.pt.md, packages/doctrina-cli/README.md
  Verify: node --test packages/doctrina-cli/test/playbooks.test.js packages/doctrina-cli/test/deprecation.test.js
