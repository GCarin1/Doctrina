# Change 0367-recurring-failures — A failure that recurs across changes is turned into a lock, or skipped on the record

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product
- **Affects specs:** insight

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

`skill suggest` looked for lessons in the history, and someone had to
remember to run it and write the skill. A memory of lessons grows, ages
and depends on the model paying attention; a test does not. The same
failure stopping a second change is the moment to put a lock on it.

## What

- Failed task Verifys and stopped closes are logged under a signature; one that stopped two changes is recurring, named by next with the strongest fix (test, check, rule, skill) and settled with metrics --failures --resolve --by or --skip in the versioned .doctrina/recurring.json.

## Scope boundaries

- packages/doctrina-cli/src/lib/failure-log.js, src/commands/change.js, src/commands/close.js, src/lib/actions.js, src/commands/metrics.js, docs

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

<!-- doctrina:applied-deltas specs/insight/delta.md=b9c38e21,545ea216,4ff5673b,d90b5a5b -->
