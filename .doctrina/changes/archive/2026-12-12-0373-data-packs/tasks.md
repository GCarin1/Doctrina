# Tasks — Change 0373-data-packs

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0373-data-packs` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Packs with check-digit validators, profile and fixture in data-packs.js
  Files: packages/doctrina-cli/src/lib/data-packs.js, packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js
  Verify: node --test packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js
- [x] Scan and hook read guard.packs and guard.data; guard profile and fixture subcommands
  Files: packages/doctrina-cli/src/lib/secret-guard.js, packages/doctrina-cli/src/commands/guard.js, packages/doctrina-cli/src/lib/commands.js
  After: 1
  Verify: node --test packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js
- [x] Docs EN/PT, READMEs, npm README, AGENTS template surface and CHANGELOG
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, README.md, README.pt.md, docs/en/README.md, docs/pt/README.md, packages/doctrina-cli/README.md, .doctrina/templates/AGENTS.md.template, packages/doctrina-cli/templates/AGENTS.md.template, CHANGELOG.md
  After: 2
  Verify: node scripts/check-docs.js
