# Tasks — Change 0377-guess-needs-name

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0377-guess-needs-name` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Named rule in the ranking and work
  Files: packages/doctrina-cli/src/lib/work-model.js, packages/doctrina-cli/src/commands/work.js, packages/doctrina-cli/test/o-palpite-precisa-do-nome.test.js
  Verify: node --test packages/doctrina-cli/test/o-palpite-precisa-do-nome.test.js packages/doctrina-cli/test/scaffolded-delta.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
