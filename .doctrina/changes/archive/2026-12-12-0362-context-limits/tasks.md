# Tasks — Change 0362-context-limits

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0362-context-limits` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Measure the four scenarios and judge them against the limits
  Files: packages/doctrina-cli/src/lib/context-budget.js, packages/doctrina-cli/src/commands/context.js, packages/doctrina-cli/src/lib/config.js, packages/doctrina-cli/test/o-contexto-tem-orcamento-que-reprova.test.js
  Verify: node --test packages/doctrina-cli/test/o-contexto-tem-orcamento-que-reprova.test.js
- [x] This repository's limits, in verify and CI
  After: 1
  Files: .doctrina/config.json, .doctrina/verify.json, .github/workflows/ci.yml
  Verify: node packages/doctrina-cli/src/index.js context --check
- [x] Docs and changelog
  After: 1
  Files: docs/**, CHANGELOG.md
  Verify: node scripts/check-docs.js
