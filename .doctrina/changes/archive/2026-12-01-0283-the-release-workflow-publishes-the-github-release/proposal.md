# Change 0283-the-release-workflow-publishes-the-github-release — The Release workflow publishes the GitHub Release

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** runtime (confident; signals: workflow, tag) — opened anyway (--force)
- **Affects specs:** gates

<!--
Optional, and usually absent. The closing docs gate reads COMMAND and FLAG
names out of the prose below and asks for documentation when it finds any.
It cannot tell a change from a mention: explaining an effect, or writing a
Scope boundaries line about what this deliberately does NOT touch, names
things just as loudly as changing them would.

When that happens, say so on the record instead of forcing the close:

- **Documented surface:** n/a — names two commands to explain an effect; alters neither

`none` reads the same as `n/a`, and a BARE one silences nothing — the
reason is the declaration.
-->

## Why

The GitHub Releases page stops at v0.22.0 while npm and the tags are at 0.22.3: the Release workflow publishes to npm and pushes the tag, but never creates the GitHub Release — the earlier ones were made by hand. The workflow creates the Release of each published tag, with its CHANGELOG section as the notes, and backfills every vX.Y.Z tag that has none.

## What

- New `scripts/github-releases.mjs` (zero dependencies): plans and creates the missing GitHub Releases from the tags and the CHANGELOG.
- `.github/workflows/release.yml`: the step that runs it after the tag. Skill `cut-a-release`: check npm, the tag and the Release. Gates spec Source names the script.
- Gates spec: one requirement, one criterion. CHANGELOG (in 0.22.4).

## Scope boundaries

- Releases made by hand before the newest one (v0.8.1 has none) are left alone.
- **Documented surface:** n/a — names no Doctrina command or flag

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/gates/delta.md=1274814e,f4c274c3,d90b5a5b -->
