# Tasks — Change 0344-messages-name-what-they-did

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0344-messages-name-what-they-did` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] delivery tick names the boxes
  Files: src/commands/delivery.js
  Verify: test/as-mensagens-nomeiam-o-que-fizeram.test.js
- [x] coverage quotes the spec header; check names change fill
  Files: src/commands/coverage.js, src/lib/analysis.js
  Verify: the same test
- [x] EARS shapes in help and the bootstrap playbook; golden recaptured
  Files: src/commands/spec.js, .doctrina/templates/playbooks/bootstrap.md.template
  Verify: test/playbooks.test.js
