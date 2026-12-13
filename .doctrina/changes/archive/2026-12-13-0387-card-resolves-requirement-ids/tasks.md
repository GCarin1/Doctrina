# Tasks — Change 0387-card-resolves-requirement-ids

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0387-card-resolves-requirement-ids` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Resolve ids on the card
  Files: packages/doctrina-cli/src/lib/task-card.js, packages/doctrina-cli/src/lib/requirements.js, packages/doctrina-cli/src/commands/show.js, packages/doctrina-cli/test/o-cartao-resolve-os-ids.test.js
  Verify: node --test packages/doctrina-cli/test/o-cartao-resolve-os-ids.test.js packages/doctrina-cli/test/comment-is-not-content.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
