# Change 0299-close-gates-the-criteria-its-change-writes — close gates the criteria its change writes

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: acceptance, change)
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

close gates only the acceptance criteria its own change writes; unproven criteria the change does not touch are carried debt, visible but not gated — absorb leaves baseline criteria [unverified] on purpose and the first change then did not close

## What

- `lib/coverage-model.js`: `collect` takes `carry`, the criteria a change writes per capability; an unproven criterion outside it is remapped to deferred with `carried: true`. `criteriaWritten` and `criterionKey` read them from the delta ops.
- `lib/scan.js`: `changeDeltaOps` reads each delta's capability and ops.
- `commands/close.js` passes them to the coverage step; `commands/coverage.js` prints carried rows and counts, names the spec file of each failing capability, and its bare-criterion line names the honest exits instead of "keep it [unverified]".
- `lib/actions.js` and the proposal template say the same.
- ADR 0034 records the decision; spec gates, event 6, carries it.

## Scope boundaries

- `coverage --strict` run by hand is unchanged: nothing is carried outside a close.
- A citation that does not resolve stays gated wherever it sits.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=887bdbcd,4d7b4f03,d90b5a5b -->
