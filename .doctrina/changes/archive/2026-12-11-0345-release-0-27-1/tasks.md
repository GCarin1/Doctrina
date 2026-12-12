# Tasks — Change 0345-release-0-27-1

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0345-release-0-27-1` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] stamp 0.27.1 and move Unreleased under it
  Files: package.json files, CHANGELOG.md
  Verify: node scripts/release.mjs 0.27.1
- [x] agent changelog entry for 0.27.1
  Files: src/lib/commands.js
