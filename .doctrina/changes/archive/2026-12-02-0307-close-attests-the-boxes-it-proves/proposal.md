# Change 0307-close-attests-the-boxes-it-proves — close attests the boxes it proves

- **Status:** applied
- **Applied:** 2026-12-02
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on; signals: change)
- **Affects specs:** gates, authoring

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

close ticks the Verification boxes it proves itself — Automated checks pass once verify passes, the criteria box once coverage passes — so change tick --all no longer ticks a claim before its proof; the close preflight, change check and next stop counting those boxes as blockers while the close can attest them

## What

- `lib/gates.js`: `attestingGate` recognises the two Verification boxes a close gate proves; `tickAttested` ticks them; `verification.blockers` and `checkTransition` take `closeAttests`.
- `commands/close.js`: the preflight passes `closeAttests`; the verify and coverage steps tick their box when they pass.
- `commands/change.js`: `tick --all` leaves those boxes and names them; the listing marks them; `change check` previews with `closeAttests` and says which boxes the close ticks.
- `lib/actions.js`: `next` reads the archive gate with `closeAttests`.
- ADR 0035; tests that archived by hand now tick the boxes a hand archive needs.

## Scope boundaries

- `change archive` by hand: unchanged, it asks for every box.
- A Verification box the author adds stays the author's to prove and tick.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=4ca2805e,25bfc9ec,d90b5a5b specs/gates/delta.md=3a2ceea4,4ed470a4,d90b5a5b -->
