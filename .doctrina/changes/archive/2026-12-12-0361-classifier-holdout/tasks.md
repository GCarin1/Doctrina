# Tasks — Change 0361-classifier-holdout

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0361-classifier-holdout` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Held-out suite first, then symptom and opening-verb rules
  Files: .doctrina/evals/triage-holdout.json, .doctrina/evals/triage.json, packages/doctrina-cli/src/lib/triage-model.js, packages/doctrina-cli/test/o-classificador-le-o-sintoma.test.js
  Verify: node --test packages/doctrina-cli/test/o-classificador-le-o-sintoma.test.js
- [x] Both suites hold their floors in eval
  After: 1
  Files: .doctrina/evals/**
  Verify: node packages/doctrina-cli/src/index.js eval
- [x] Docs and changelog
  After: 1
  Files: docs/**, CHANGELOG.md
  Verify: node scripts/check-docs.js
