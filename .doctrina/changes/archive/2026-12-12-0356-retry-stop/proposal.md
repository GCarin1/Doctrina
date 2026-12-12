# Change 0356-retry-stop — Three failures of the same Verify stop the change until a person unblocks it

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

Nothing stopped an agent from trying the same fix again and again: each
try costs, and each fills the context with what did not work. The receipts
from change 0355 already record every Verify run, so they can count the
failures in a row and stop the change at the third until a person decides
what changes — a decision the agent's own shell cannot record.

## What

- Receipts count a task's failures in a row of the same Verify; the second failure prints both attempts and says to change the approach; the third stops change tick, change check and close until a person runs the new change unblock <id> [n] --reason, which refuses off an interactive terminal; a pass, another command or a decision starts the count again.

## Scope boundaries

- packages/doctrina-cli/src/lib/task-receipts.js, src/commands/change.js, src/commands/close.js, src/lib/commands.js, docs, READMEs (88 operations)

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

<!-- doctrina:applied-deltas specs/receipts/delta.md=e0531291,a01a4c2b,6b54e6fb,d90b5a5b -->
