# Change 0355-task-receipts — change tick runs the card's Verify and records a receipt; the close re-checks the receipts

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product (confident; signals: new capability, change)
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

A task card already says how it is proven: its `Verify:` line. `change
tick` only ticked the box — a card whose Verify always failed was ticked
with exit 0, so "done" meant "somebody said so". Running the line the
planner already wrote makes "done" mean proven, and surfaces a failure at
the task that caused it rather than at the close. A dogfood round also
found boxes ticked by editing the file; the close now runs those again.

## What

- change tick runs a task card's Verify command (printed first, bounded, the process tree killed past it) and ticks only on exit 0, writing a receipt with the command, exit, duration and code fingerprint, sealed outside the tree; Verify: manual — <seen> is a declaration; the close re-runs every ticked task whose receipt is missing, failed, changed, on other code or edited, before the apply; change check previews it; the card's When done says the tick runs the check; SECURITY.md lists tasks.md as executable configuration (ADR 0043).

## Scope boundaries

- packages/doctrina-cli/src/lib/task-receipts.js, src/commands/change.js, src/commands/close.js, src/lib/task-card.js, SECURITY.md, ADR 0043, the receipts spec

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

<!-- doctrina:applied-deltas specs/receipts/delta.md=text:162d980c -->
