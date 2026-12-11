# Tasks — Change 0346-delivery-observe

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0346-delivery-observe` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] observe() in lib and the delivery observe subcommand
  Files: src/lib/delivery.js, src/commands/delivery.js
  Verify: test/a-entrega-registra-o-que-observou.test.js
- [x] check, next, playbook, template and workspace agents name it
  Files: src/lib/delivery.js, src/lib/workspace-view.js, src/lib/workspace-agents.js, .doctrina/templates
  Verify: the same test
- [x] catalog, docs EN/PT, READMEs, AGENTS template surface
  Files: src/lib/commands.js, docs/*/cli-reference.md
  Verify: test/commands.test.js, node scripts/check-docs.js
