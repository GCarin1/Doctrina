# Tasks — Change 0368-mode-experiment

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0368-mode-experiment` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Modes, hidden tests, the per-mode report and --save
  Files: packages/doctrina-cli/src/lib/eval-outcome.js, packages/doctrina-cli/src/lib/eval-model.js, packages/doctrina-cli/src/commands/eval.js, packages/doctrina-cli/test/o-experimento-compara-os-modos.test.js, packages/doctrina-cli/test/o-agente-e-julgado-pelo-disco.test.js
  Verify: node --test packages/doctrina-cli/test/o-experimento-compara-os-modos.test.js packages/doctrina-cli/test/o-agente-e-julgado-pelo-disco.test.js
- [x] The experiment suite
  After: 1
  Files: .doctrina/evals/**
  Verify: node --test packages/doctrina-cli/test/o-experimento-compara-os-modos.test.js
- [x] Docs and changelog
  After: 1
  Files: docs/**, CHANGELOG.md
  Verify: node scripts/check-docs.js
