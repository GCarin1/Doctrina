# Change 0396-a-stop-follows-the-task-not-its-command — A stop follows the task, not its command

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product
- **Affects specs:** receipts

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

The third failure stops a change so that a person looks before more tokens go
into the same wall. The count was kept per command, and the command sits in a
file the agent edits: a scratch run failed twice, changed the `Verify:` line,
and had a fresh count. The stop was reachable only by an agent that kept the
line as it was, and nothing on the record showed that a check had been
rewritten until it passed.

## What

- The receipts count failures per task, follow a card that moves or is reworded, and keep the Verify lines changed after a failure for the dossier.

## Scope boundaries

- A card with no failure recorded is free to change its Verify line as before.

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

<!-- doctrina:applied-deltas specs/receipts/delta.md=e4779e5d,0a0ef8b4,d90b5a5b -->
