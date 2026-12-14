# Tasks — Change 0404-release-0-29-1

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0404-release-0-29-1` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Stamp 0.29.1
  Files: packages/doctrina-cli/package.json, package-lock.json, CHANGELOG.md, AGENTS.md, README.md, packages/doctrina-cli/README.md, docs, SECURITY.md, .doctrina/index.json, examples, packages/doctrina-cli/src/lib/commands.js
  Verify: node scripts/release.mjs --check
