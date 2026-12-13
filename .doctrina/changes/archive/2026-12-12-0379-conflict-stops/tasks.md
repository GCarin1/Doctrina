# Tasks — Change 0379-conflict-stops

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0379-conflict-stops` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Playbook rule and goldens
  Files: .doctrina/templates/playbooks/work.md.template, packages/doctrina-cli/templates/playbooks/work.md.template, packages/doctrina-cli/test/fixtures/playbooks/work.txt, packages/doctrina-cli/test/fixtures/playbooks/work-ansi.txt, packages/doctrina-cli/test/fixtures/playbooks/pinned.txt, packages/doctrina-cli/test/fixtures/playbooks/thin.txt, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/playbooks.test.js
