# Change 0359-card-after — Cards declare After: the tasks they wait for; only released tasks are handed out

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product (confident; signals: declare)
- **Affects specs:** authoring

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

Cards followed the order of the file, with no dependency declared. The
executor does not see the whole plan: when the order lives only in the
planner's head, someone tests what does not exist yet. A line on the card
makes the order something the tool hands out, not something to remember.

## What

- A card's After: line holds a task until the tasks it names are ticked: change card hands out only a released task, change tick refuses an early one, next names released and waiting tasks, and validate refuses a missing number, a self-wait and a cycle.

## Scope boundaries

- packages/doctrina-cli/src/lib/task-card.js, src/commands/change.js, src/lib/actions.js, src/lib/validation-model.js, docs, changelog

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=51965548,af72ef3a,0f93c6bf,d90b5a5b -->
