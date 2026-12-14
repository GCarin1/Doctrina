# Tasks — Change 0405-o-coverage-diz-o-que-leu

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0405-o-coverage-diz-o-que-leu` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Name the Implementation the refusal read
  Files: packages/doctrina-cli/src/lib/close-preflight.js, packages/doctrina-cli/test/o-coverage-diz-o-que-leu.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/o-coverage-diz-o-que-leu.test.js packages/doctrina-cli/test/o-close-diz-tudo-o-que-o-check-diz.test.js
