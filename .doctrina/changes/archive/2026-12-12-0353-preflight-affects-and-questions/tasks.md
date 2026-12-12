# Tasks — Change 0353-preflight-affects-and-questions

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0353-preflight-affects-and-questions` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Affects mismatch and open questions
  Files: src/lib/close-preflight.js, src/commands/change.js, src/commands/close.js
  Verify: test/o-preflight-ve-o-que-o-adversario-via.test.js
- [x] decision new --light
  Files: src/commands/decision.js, .doctrina/templates/decision-light.md.template
  Verify: the same test
