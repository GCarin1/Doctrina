# Change 0395-risk-does-not-go-down-by-itself — Risk does not go down by itself

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** safeguards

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

The approval of a high-risk change hangs on one header, and the agent that
needs the approval was able to rewrite it: a scratch run lowered the risk with
`spec set`, ticked the tasks and closed, with no refusal and no record. A
safeguard whose switch sits beside the one it guards is off whenever it is in
the way.

## What

- riskOf counts the higher of the spec on disk and the committed one; spec set lowers a risk only in a terminal; the hook denies the command and asks before the edit.

## Scope boundaries

- A lower risk that is committed counts: the pull request is where it is reviewed.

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=b8ed5171,b240be20,49df88eb,d90b5a5b -->
