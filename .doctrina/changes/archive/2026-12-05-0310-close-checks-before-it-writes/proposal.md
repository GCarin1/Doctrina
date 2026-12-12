# Change 0310-close-checks-before-it-writes — close checks before it writes

- **Status:** applied
- **Applied:** 2026-12-05
- **Date:** 2026-12-05
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on; signals: spec)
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

close checks the gates that can stop it after the apply — the coverage of the spec as the delta will leave it, and the docs gate — before it writes anything; a close that would stop there refuses with nothing written (AEGIS field report P1)

## What

- `lib/change-ops.js`: `projectedSpecs` computes the specs as the change's MODIFIED ops and ADDED bodies will leave them, in memory.
- `lib/coverage-model.js`: `collect` reads projected `texts` and, for a change with no delta, carries every unproven criterion (`carryAll`); `closeCoverageGaps` takes `texts`.
- `commands/close.js`: before writing, a change not yet applied is asked coverage (on the projection) and the docs and changelog gates; a refusal writes nothing. The coverage step of a change with no delta carries the tree.
- ADR 0037; tests that relied on a stop after the apply now stop before it, or stop at verify.

## Scope boundaries

- The verify step still runs after the apply: it is resumable, and running it twice would double the slowest step.
- A REMOVED delta or unappliable ops are left to the apply step.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=ef43924c,ca7d45d7,3799cc51,d90b5a5b -->
