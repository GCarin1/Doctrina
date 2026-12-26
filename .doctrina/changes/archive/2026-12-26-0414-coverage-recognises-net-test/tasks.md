# Tasks — Change 0414-coverage-recognises-net-test

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0414-coverage-recognises-net-test` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Recognise .NET test file names
  Files: packages/doctrina-cli/src/lib/coverage-model.js, packages/doctrina-cli/test/coverage-reconhece-testes-dotnet.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/coverage-reconhece-testes-dotnet.test.js
