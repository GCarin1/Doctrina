# Change 0358-card-scope — A change's scope comes from its cards; writes outside it are seen before the close

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product (signals: change)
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

There was no scope: a `## Scope` section written in a proposal was ignored
without an error, and the cards' `Files:` lines were information for
whoever read them. A form asked before each task goes unfilled; the
planner already writes `Files:` to steer the executor, so that same line
becomes the limit, and every write outside it is seen before the close.

## What

- A change's scope is the union of its cards' Files: lines plus what change scope --add records with a reason; writes outside every open change's scope are noted by the guard hook as they happen and listed by the new change scope, change check, review --change and the close, which warns by default and refuses before the apply with config scope block; a change with no Files: line has no declared scope.

## Scope boundaries

- packages/doctrina-cli/src/lib/task-scope.js, src/lib/task-receipts.js, src/lib/secret-guard.js, src/commands/change.js, src/commands/close.js, src/commands/review.js, src/lib/config.js, src/lib/commands.js, docs, READMEs (90 operations)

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

<!-- doctrina:applied-deltas specs/receipts/delta.md=0607fc9c,ca563cba,e5c214a7,b649f03d,d90b5a5b -->
