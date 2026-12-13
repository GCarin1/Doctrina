# Tasks — Change 0371-skill-gain

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0371-skill-gain` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] The verdict, the install in the throwaway project and eval --skill
  Files: packages/doctrina-cli/src/lib/skill-gain.js, packages/doctrina-cli/src/lib/eval-outcome.js, packages/doctrina-cli/src/commands/eval.js, packages/doctrina-cli/test/a-skill-prova-o-ganho.test.js
  Verify: node --test packages/doctrina-cli/test/a-skill-prova-o-ganho.test.js
- [x] skill list marks and doctor names
  After: 1
  Files: packages/doctrina-cli/src/commands/skill.js, packages/doctrina-cli/src/commands/doctor.js, packages/doctrina-cli/src/lib/gates.js
  Verify: node --test packages/doctrina-cli/test/a-skill-prova-o-ganho.test.js
- [x] Docs and changelog
  After: 1
  Files: docs/**, CHANGELOG.md
  Verify: node scripts/check-docs.js
