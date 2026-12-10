# Change 0327-the-pack-cuts-an-added-delta-to-the-task — The pack cuts an ADDED delta to the task

- **Status:** applied
- **Applied:** 2026-12-10
- **Date:** 2026-12-10
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** insight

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

the context pack cuts an open change's ADDED delta to the task, as it cuts a spec, so a change that adds a large spec does not overflow every pack

## What

- context --for slices an ADDED delta of the change in focus like a spec, and reads a parked change's proposal without the template's comments.

## Scope boundaries

- src/commands/context.js: focus ADDED delta through sliceSpec; parked entry through withoutComments
- spec insight requirement + criterion; cli-reference EN+PT; CHANGELOG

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

<!-- doctrina:applied-deltas specs/insight/delta.md=d0cf52f7,3789ef76,d90b5a5b -->
