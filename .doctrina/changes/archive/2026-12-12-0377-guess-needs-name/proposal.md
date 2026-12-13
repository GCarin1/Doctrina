# Change 0377-guess-needs-name — A guessed delta needs the capability named

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product (signals: spec)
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

Dogfood 8, item 1. In the comparison runs ten of twelve requests for a new capability — a payment function, a price parser — were ranked into the cart spec they shared two to four words with, and `work` prefilled a MODIFIED delta there. Every agent then had to delete the folder by hand and fix the Affects header. A guess is worth writing when the request names the capability; shared vocabulary alone is not that.

## What

- work prefills a ranked delta only when the request names the capability or shares at least half of its terms with it; otherwise no delta, and the ranking says so.

## Scope boundaries

- work-model ranking (named), work.js guess rule and messages; docs EN/PT; CHANGELOG.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=88559bb0,84e06608,d90b5a5b -->
