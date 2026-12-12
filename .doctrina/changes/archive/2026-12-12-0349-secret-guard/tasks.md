# Tasks — Change 0349-secret-guard

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0349-secret-guard` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] secret-guard lib and guard command
  Files: src/lib/secret-guard.js, src/commands/guard.js
  Verify: test/o-guarda-barra-segredo-e-zona.test.js
- [x] default-on: adapters install the hook, verify --init seeds the scan
  Files: .doctrina/templates/adapters, src/commands/verify.js
  Verify: the same test
- [x] catalog, docs, counts, surface block, updated tests
  Files: src/lib/commands.js, docs, README
  Verify: test/commands.test.js
