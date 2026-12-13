# Tasks — Change 0398-an-older-cli-does-not-lock-the-agent

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0398-an-older-cli-does-not-lock-the-agent` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] the hook asks when its doctrina has no guard
  Files: .doctrina/templates/adapters/claude/.claude/settings.json.template, .doctrina/templates/adapters/cursor/.cursor/hooks.json.template, packages/doctrina-cli/src/lib/adapters.js, packages/doctrina-cli/src/commands/upgrade.js
  Verify: node --test packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js
- [x] doctor asks the doctrina the hook runs
  Files: packages/doctrina-cli/src/lib/guard-probe.js, packages/doctrina-cli/src/commands/doctor.js, packages/doctrina-cli/src/lib/install.js, packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js
  Verify: node --test packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js packages/doctrina-cli/test/o-doctor-nomeia-o-binario-que-roda.test.js
- [x] document it
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node scripts/check-docs.js
