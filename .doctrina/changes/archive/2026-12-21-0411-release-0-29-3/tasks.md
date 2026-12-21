# Tasks — Change 0411-release-0-29-3

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0411-release-0-29-3` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Stamp 0.29.3
  Files: packages/doctrina-cli/package.json, package-lock.json, CHANGELOG.md, AGENTS.md, README.md, README.pt.md, packages/doctrina-cli/README.md, SECURITY.md, .doctrina/index.json, examples, packages/doctrina-cli/src/lib/commands.js
  Verify: node scripts/release.mjs --check
