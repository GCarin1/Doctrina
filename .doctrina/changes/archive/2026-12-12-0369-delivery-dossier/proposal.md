# Change 0369-delivery-dossier — The close writes a dossier: what changed, who authorised it and how it is known to work

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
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

A reviewer asks what changed, who authorised it and how it is known to
work, and had to rebuild the answer from the conversation with the agent.
By the time a change closes, every part of the answer is already recorded;
it only has to be put in one place.

## What

- The close writes dossier.md and dossier.json beside the archived change from what it recorded; delivery status names each archived change's dossier.

## Scope boundaries

- packages/doctrina-cli/src/lib/dossier.js, src/commands/close.js, src/commands/delivery.js, docs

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

<!-- doctrina:applied-deltas specs/receipts/delta.md=ad9d6e3a,cfa3080e,d661c2ba,d90b5a5b -->
