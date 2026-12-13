# Tasks — Change 0391-slug-skips-paths

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0391-slug-skips-paths` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Path-free slug
  Files: packages/doctrina-cli/src/lib/lexicon.js, packages/doctrina-cli/test/o-id-ignora-o-caminho.test.js, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  Verify: node --test packages/doctrina-cli/test/o-id-ignora-o-caminho.test.js
