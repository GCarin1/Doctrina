# Change 0407-a-chore-se-diz-chore — A chore's lane says chore first

- **Status:** applied
- **Applied:** 2026-12-18
- **Date:** 2026-12-18
- **Owner:**
- **Lane:** product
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

Field report on 0.29.1 (2026-12-18): `work --chore` wrote "Lane: product (confident; signals: documentar) — opened as chore", which read as a contradiction; the index, the dossier and the cost ledger read the first word and counted the chore as product.

## What

- A change opened as a chore records its lane as chore first, with what the classifier read after it.

## Scope boundaries

<!-- Anything adjacent that this change deliberately does NOT touch. -->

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=18544b7d,401b7f8e,d90b5a5b -->
