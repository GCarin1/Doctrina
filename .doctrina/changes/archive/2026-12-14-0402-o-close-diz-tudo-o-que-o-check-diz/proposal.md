# Change 0402-o-close-diz-tudo-o-que-o-check-diz — The close names every blocker the check names

- **Status:** applied
- **Applied:** 2026-12-14
- **Date:** 2026-12-14
- **Owner:**
- **Lane:** product
- **Affects specs:** gates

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

In the 0.28 x 0.29 comparison two agents ran the close, saw only "1 unchecked task", ticked it and met the coverage refusal that `change check` had listed; three were confused that `Implementation: partial — <why>` did not defer a criterion's proof; and the check's "ready to apply" above "fail 2 areas" read as a contradiction.

## What

- The close names, with its unchecked boxes, every refusal the check names after them; the coverage message says only planned defers a proof; the check's structure line names itself.

## Scope boundaries

- close.js, close-preflight.js, actions.js and analyze.js messages; no gate decides differently.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=509aaea2,ba96e3dc,c95ee735,5d79042b,d90b5a5b -->
