# Change 0368-mode-experiment — The mode experiment: the same tasks run direct and with cards, measured and saved

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product
- **Affects specs:** triage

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

Coordination has a fixed cost; for a small task, dividing the work can
cost more than doing it. The turning point has to be measured, not
assumed, so the work command can one day recommend a mode on evidence —
and so a result against cards is published like any other.

## What

- Outcome suites take modes (direct without Doctrina, cards with a prefix) and hidden_tests written after the agent finishes; the report gives pass rate, mean time and defect rate per mode, and --save writes method, data and result; a five-task experiment suite ships; case commands drop NODE_TEST_CONTEXT.

## Scope boundaries

- packages/doctrina-cli/src/lib/eval-outcome.js, src/lib/eval-model.js, src/commands/eval.js, .doctrina/evals/experiment.json, .doctrina/evals/outcome.json, docs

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

<!-- doctrina:applied-deltas specs/triage/delta.md=5968d24d,06bfe852,d90b5a5b -->
