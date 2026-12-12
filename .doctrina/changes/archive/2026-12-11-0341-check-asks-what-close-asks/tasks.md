# Tasks — Change 0341-check-asks-what-close-asks

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0341-check-asks-what-close-asks` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] share the pre-apply refusals between close and change check
  Files: src/lib/close-preflight.js, src/commands/close.js, src/commands/change.js
  Verify: test/o-check-pergunta-o-que-o-close-pergunta.test.js
- [x] name the archive and the step when a close stops after its archive
  Files: src/commands/close.js
  Verify: the same test
