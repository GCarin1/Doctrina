# Tasks — Change 0399-release-0-29-0

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0399-release-0-29-0` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] stamp 0.29.0 and write its changelogs
  Files: packages/doctrina-cli/package.json, package-lock.json, CHANGELOG.md, AGENTS.md, README.md, README.pt.md, packages/doctrina-cli/README.md, SECURITY.md, examples, packages/doctrina-cli/src/lib/commands.js
  Verify: node scripts/release.mjs --check
