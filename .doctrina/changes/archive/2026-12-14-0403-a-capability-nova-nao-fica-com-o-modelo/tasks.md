# Tasks — Change 0403-a-capability-nova-nao-fica-com-o-modelo

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0403-a-capability-nova-nao-fica-com-o-modelo` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Name and refuse template leftovers in a new capability
  Files: packages/doctrina-cli/src/lib/spec-ops.js, packages/doctrina-cli/src/lib/change-ops.js, packages/doctrina-cli/src/lib/analysis.js, packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/test/a-capability-nova-nao-fica-com-o-modelo.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/a-capability-nova-nao-fica-com-o-modelo.test.js packages/doctrina-cli/test/a-capability-nova-nasce-na-change.test.js
