# Change 0370-card-levels — Cards carry a level and a recommended model; metrics learns which level suffices

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** runtime (signals: config) — opened anyway (--force)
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

The model was chosen per role in a workspace, so a trivial task and a hard
one went to the same executor. Fixed tables of which model fits what age
with every release; this project's own receipts say which level suffices
for which work, once there are enough of them.

## What

- Cards carry Level: light|standard|strong and show the model config levels names; a second failure recommends one level up, once; receipts record the level and metrics --levels reports first-try rates, suggesting a move only over 20 tasks.

## Scope boundaries

- packages/doctrina-cli/src/lib/card-levels.js, src/lib/task-card.js, src/commands/change.js, src/commands/metrics.js, src/lib/config.js, docs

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

<!-- doctrina:applied-deltas specs/receipts/delta.md=748549f3,b4a771c9,74cf3720,d90b5a5b -->
