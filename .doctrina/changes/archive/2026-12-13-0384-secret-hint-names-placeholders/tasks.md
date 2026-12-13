# Tasks — Change 0384-secret-hint-names-placeholders

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0384-secret-hint-names-placeholders` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Placeholder words and hint
  Files: packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/src/commands/guard.js, packages/doctrina-cli/test/o-segredo-falso-diz-que-e.test.js
  Verify: node --test packages/doctrina-cli/test/o-segredo-falso-diz-que-e.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
