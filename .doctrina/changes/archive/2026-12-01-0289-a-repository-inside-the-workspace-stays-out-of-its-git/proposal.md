# Change 0289-a-repository-inside-the-workspace-stays-out-of-its-git — A repository inside the workspace stays out of the workspace's git

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: add)
- **Affects specs:** workspace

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

A workspace created in the folder that already holds its repositories versions them as embedded git repositories: git add -A in the workspace stages api/ and web/ as gitlinks, and the planner has to git rm --cached them. workspace add of a repository inside the workspace directory writes it to the workspace's .gitignore.

## What

- `commands/workspace.js`: workspace add writes an inner repository to the workspace's .gitignore. Workspace docs EN/PT, CHANGELOG. Workspace spec: one requirement, one criterion.

## Scope boundaries

- Repositories outside the workspace folder are untouched.
- **Documented surface:** n/a — names workspace add to explain an effect; no command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each affected criterion cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] as declared debt (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/workspace/delta.md=b882fd98,fab5e093,d90b5a5b -->
