# Tasks — Change 0393-guard-fixture-replaces-every

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0393-guard-fixture-replaces-every` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] replace every value and report the fields' types
  Files: packages/doctrina-cli/src/lib/data-packs.js, packages/doctrina-cli/src/commands/guard.js, packages/doctrina-cli/src/lib/commands.js
  Verify: node --test packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js
- [x] recognise a copy by its recorded content
  Files: packages/doctrina-cli/src/lib/fixture-seal.js, packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js
  Verify: node --test packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js
- [x] document it
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, SECURITY.md, CHANGELOG.md
  Verify: node scripts/check-docs.js
