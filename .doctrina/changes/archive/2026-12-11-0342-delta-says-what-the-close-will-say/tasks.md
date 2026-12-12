# Tasks — Change 0342-delta-says-what-the-close-will-say

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0342-delta-says-what-the-close-will-say` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] append-header on a state header joins its note
  Files: src/lib/spec-ops.js
  Verify: test/o-delta-diz-o-que-o-close-dira.test.js
- [x] EARS advice names the op; unproven [verified] criteria named at the write
  Files: src/lib/delta-advice.js, src/lib/change-ops.js
  Verify: the same test
- [x] change delta --help shows each EARS shape
  Files: src/commands/change.js
- [x] append-requirement into an empty section keeps the blank line before the next heading
  Files: src/lib/spec-ops.js
  Verify: test/o-delta-diz-o-que-o-close-dira.test.js
- [x] change delta prints the number each appended line will have
  Files: src/lib/change-ops.js, src/lib/delta-advice.js, src/commands/change.js
  Verify: test/o-delta-diz-o-que-o-close-dira.test.js
