# Tasks — Change 0407-a-chore-se-diz-chore

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0407-a-chore-se-diz-chore` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Lane header leads with the lane opened
  Files: packages/doctrina-cli/src/commands/work.js, .doctrina/config.json, docs/en/workflow.md, docs/pt/workflow.md, packages/doctrina-cli/src/lib/views.js, packages/doctrina-cli/test/lane-record.test.js, packages/doctrina-cli/test/a-chore-se-diz-chore.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/lane-record.test.js packages/doctrina-cli/test/a-chore-se-diz-chore.test.js
