# Tasks — Change 0374-skill-paths-preset-version

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0374-skill-paths-preset-version` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Skills by path on the card, inside the card budget
  Files: packages/doctrina-cli/src/lib/skill-paths.js, packages/doctrina-cli/src/lib/task-card.js, packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js, .doctrina/skills/add-cli-command.md, .doctrina/skills/keep-docs-en-pt-parity.md
  Verify: node --test packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js
- [x] Preset version and origin recorded; doctor names a newer version
  Files: packages/doctrina-cli/src/lib/preset.js, packages/doctrina-cli/src/commands/doctor.js, packages/doctrina-cli/src/lib/gates.js, packages/doctrina-cli/test/um-preset-leva-a-casa-da-organizacao.test.js
  After: 1
  Verify: node --test packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js
- [x] Docs EN/PT and CHANGELOG
  Files: docs/en/skills.md, docs/pt/skills.md, docs/en/templates.md, docs/pt/templates.md, CHANGELOG.md
  After: 2
  Verify: node scripts/check-docs.js
