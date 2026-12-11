# Change 0330-delivery-close-names-the-uncommitted-paths — delivery close names the uncommitted paths

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:**
- **Lane:** product
- **Affects specs:** delivery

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

the delivery close note on uncommitted code names the paths, so the planner knows what to commit in each repository

## What

- delivery close names the uncommitted paths of each routed repository, not a count.

## Scope boundaries

- src/commands/delivery.js: the close note; spec delivery requirement + criterion; cli-reference EN+PT; CHANGELOG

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

<!-- doctrina:applied-deltas specs/delivery/delta.md=e43d14f5,32edc4ef,d90b5a5b -->
