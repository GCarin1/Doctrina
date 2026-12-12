# Tasks — Change 0347-release-0-28-0

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0347-release-0-28-0` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] stamp 0.28.0 and move Unreleased under it
  Files: package.json files, CHANGELOG.md
  Verify: node scripts/release.mjs 0.28.0
- [x] agent changelog entry for 0.28.0
  Files: src/lib/commands.js
