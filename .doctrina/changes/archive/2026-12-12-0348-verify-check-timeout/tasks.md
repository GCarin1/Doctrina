# Tasks — Change 0348-verify-check-timeout

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0348-verify-check-timeout` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] timeout, HANG and tree kill in runTee
  Files: src/commands/verify.js
  Verify: test/um-check-que-trava-e-morto.test.js
- [x] verify --init writes timeout 300
  Files: src/commands/verify.js
  Verify: the same test
