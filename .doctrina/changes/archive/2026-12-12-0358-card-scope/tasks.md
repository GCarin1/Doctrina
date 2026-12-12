# Tasks — Change 0358-card-scope

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0358-card-scope` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Scope from the cards and additions with a reason
  Files: packages/doctrina-cli/src/lib/task-scope.js, packages/doctrina-cli/src/lib/task-receipts.js, packages/doctrina-cli/src/lib/config.js
  Verify: node --test packages/doctrina-cli/test/o-escopo-vem-dos-cartoes.test.js
- [x] change scope, check, review, close and the hook say the writes outside
  Files: packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/src/commands/review.js, packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/src/lib/commands.js
  Verify: node --test packages/doctrina-cli/test/o-escopo-vem-dos-cartoes.test.js packages/doctrina-cli/test/o-guarda-nao-se-deixa-desligar.test.js packages/doctrina-cli/test/deprecation.test.js
- [x] Docs, changelog, counts and the surface block
  Files: docs/**, CHANGELOG.md, README.md, README.pt.md, packages/doctrina-cli/README.md, .doctrina/templates/AGENTS.md.template, packages/doctrina-cli/test/deprecation.test.js
  Verify: node scripts/check-docs.js
