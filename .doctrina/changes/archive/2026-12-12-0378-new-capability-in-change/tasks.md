# Tasks — Change 0378-new-capability-in-change

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0378-new-capability-in-change` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] ADDED body from ops, spec new note, playbook
  Files: packages/doctrina-cli/src/lib/change-ops.js, packages/doctrina-cli/src/commands/change.js, packages/doctrina-cli/src/commands/spec.js, .doctrina/templates/playbooks/work.md.template, packages/doctrina-cli/templates/playbooks/work.md.template, packages/doctrina-cli/test/fixtures/playbooks/work.txt, packages/doctrina-cli/test/fixtures/playbooks/work-ansi.txt, packages/doctrina-cli/test/fixtures/playbooks/pinned.txt, packages/doctrina-cli/test/fixtures/playbooks/thin.txt, packages/doctrina-cli/test/a-capability-nova-nasce-na-change.test.js
  Verify: node --test packages/doctrina-cli/test/a-capability-nova-nasce-na-change.test.js packages/doctrina-cli/test/playbooks.test.js
- [x] Docs and changelog
  Files: docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node scripts/check-docs.js
