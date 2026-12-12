# Tasks — Change 0350-mcp-read-only-tools

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0350-mcp-read-only-tools` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] mcp lib and command
  Files: src/lib/mcp.js, src/commands/mcp.js
  Verify: test/o-mcp-le-a-arvore-sem-escrever.test.js
- [x] catalog, docs, counts
  Files: src/lib/commands.js, docs
  Verify: test/commands.test.js
