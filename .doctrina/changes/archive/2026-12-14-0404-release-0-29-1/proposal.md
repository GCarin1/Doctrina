# Change 0404-release-0-29-1 — release 0.29.1

- **Status:** applied
- **Applied:** 2026-12-14
- **Date:** 2026-12-14
- **Owner:**
- **Lane:** product — opened as chore
- **Affects specs:** (none — chore)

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

The person asked for 0.29.1 once every finding of the 0.28 x 0.29 comparison was fixed: changes 0400 to 0403 fix them, and CI's five-minute file timeout stops a slow Windows runner failing a file that does not hang.

## What

- Release 0.29.1: the fixes from the 0.28 x 0.29 comparison (changes 0400–0403) and the five-minute test file timeout.

## Scope boundaries

- Version stamps, CHANGELOG and the agent changelog; no behaviour change.

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each criterion this change writes cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] in a spec that declares `Implementation: planned — <why>` (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas none -->
