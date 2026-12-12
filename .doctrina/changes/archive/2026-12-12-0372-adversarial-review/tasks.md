# Tasks — Change 0372-adversarial-review

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0372-adversarial-review` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Parse findings.md with fixed categories and Repro, and write the reviewer brief
  Files: packages/doctrina-cli/src/lib/adversarial-review.js, packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js
  Verify: node --test packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js
- [x] review --adversarial and --findings, close and check gates, workspace reviewer brief
  Files: packages/doctrina-cli/src/commands/review.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/lib/workspace-agents.js
  After: 1
  Verify: node --test packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js
- [x] Docs EN/PT, CHANGELOG and SECURITY.md
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md, SECURITY.md
  After: 2
  Verify: node scripts/check-docs.js
