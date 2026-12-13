# Tasks — Change 0354-guard-gaps

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0354-guard-gaps` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Hook covers PowerShell, Grep and Glob, with path and glob decided
  Files: packages/doctrina-cli/src/lib/secret-guard.js, .doctrina/templates/adapters/claude/.claude/settings.json.template
  Verify: node --test packages/doctrina-cli/test/o-guarda-nao-tem-porta-dos-fundos.test.js
- [x] Contract template placeholder and guard as a known config key
  Files: .doctrina/templates/contract.md.template, packages/doctrina-cli/src/lib/config.js, packages/doctrina-cli/src/lib/preset.js, packages/doctrina-cli/src/lib/validation-model.js
  Verify: node --test packages/doctrina-cli/test/o-guarda-nao-tem-porta-dos-fundos.test.js
- [x] doctor warns on a missing guard hook and upgrade --write merges it; this repo installs the hook and the secrets check
  Files: packages/doctrina-cli/src/lib/adapters.js, packages/doctrina-cli/src/commands/doctor.js, packages/doctrina-cli/src/commands/upgrade.js, packages/doctrina-cli/src/lib/gates.js, .claude/settings.json, .cursor/hooks.json, .doctrina/verify.json, .github/workflows/ci.yml
  Verify: node packages/doctrina-cli/src/index.js guard scan
