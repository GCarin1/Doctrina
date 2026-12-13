# Change 0361-classifier-holdout — The classifier reads incident symptoms and the opening verb, measured on a held-out set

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

The classification decides the whole path a request takes. It scored
58/64 on the suite its rules were written against, with 3 of 6 on the
limit cases, and nothing measured whether a rule generalised. A held-out
set written before any tuning scored 54%: the rules had learned the test.

## What

- The classifier reads incident symptoms as runtime and weighs the verb that opens the request above the nouns after it; renaming a public surface is product. A 50-case held-out suite, written before tuning, went from 54% to 88% (floor 88%); the tuning suite grew to 100 cases at 100% (floor 95%).

## Scope boundaries

- packages/doctrina-cli/src/lib/triage-model.js, .doctrina/evals/triage.json, .doctrina/evals/triage-holdout.json, docs, changelog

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

<!-- doctrina:applied-deltas specs/triage/delta.md=3686d574,163fde93,577d013f,d90b5a5b -->
