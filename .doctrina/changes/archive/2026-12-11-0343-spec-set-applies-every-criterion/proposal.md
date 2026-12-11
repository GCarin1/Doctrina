# Change 0343-spec-set-applies-every-criterion — spec set applies every criterion before deriving Implementation

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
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

spec set with two --criterion applied only the last; --implementation auto derived before the call's own criteria; a bare 'verified by path' was cited twice and passed as a proof; a criterion moved without the header said nothing

## What

- spec set reads every --criterion, applies criteria before deriving --implementation auto (in memory), quotes a bare path in place, refuses a bare 'verified by' as no proof, and hints at --implementation auto when a criterion leaves the header behind.

## Scope boundaries

- src/commands/spec.js, src/lib/spec-ops.js (citeCriterion), src/lib/coverage-model.js (derivedImplementations texts), a test, CHANGELOG.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=c30bd729,f3db28dc,1e8b633f,d90b5a5b -->
