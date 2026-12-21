# Tasks — Change 0410-o-hook-nao-trava-o-agente

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0410-o-hook-nao-trava-o-agente` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Wrapper asks on a doctrina that does not start; guard reads Copilot's tools
  Files: .doctrina/templates/adapters/claude/.claude/settings.json.template, .doctrina/templates/adapters/cursor/.cursor/hooks.json.template, packages/doctrina-cli/templates, packages/doctrina-cli/src/lib/adapters.js, packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/test/o-hook-nao-trava-o-agente.test.js, .claude/settings.json, .cursor/hooks.json, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/o-hook-nao-trava-o-agente.test.js packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js
