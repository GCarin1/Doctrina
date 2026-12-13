# Tasks — Change 0363-outcome-evals

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0363-outcome-evals` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] The outcome kind: prepare, run, judge the disk, repeat
  Files: packages/doctrina-cli/src/lib/eval-outcome.js, packages/doctrina-cli/src/lib/eval-model.js, packages/doctrina-cli/src/commands/eval.js, packages/doctrina-cli/test/o-agente-e-julgado-pelo-disco.test.js
  Verify: node --test packages/doctrina-cli/test/o-agente-e-julgado-pelo-disco.test.js
- [x] The 40-case suite
  After: 1
  Files: .doctrina/evals/outcome.json
  Verify: node --test packages/doctrina-cli/test/o-agente-e-julgado-pelo-disco.test.js
- [x] SECURITY.md, docs and changelog
  After: 1
  Files: SECURITY.md, docs/**, CHANGELOG.md, packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js
  Verify: node scripts/check-docs.js
