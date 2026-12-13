# Tasks — Change 0376-approval-said-early

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0376-approval-said-early` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Approval said in work, next and close
  Files: packages/doctrina-cli/src/commands/work.js, packages/doctrina-cli/src/lib/actions.js, packages/doctrina-cli/src/commands/close.js, packages/doctrina-cli/test/a-aprovacao-e-dita-cedo.test.js
  Verify: node --test packages/doctrina-cli/test/a-aprovacao-e-dita-cedo.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
