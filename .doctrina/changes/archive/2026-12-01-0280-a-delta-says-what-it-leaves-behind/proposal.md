# Change 0280-a-delta-says-what-it-leaves-behind — A delta says what it leaves behind: stale prose and EARS shape

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: requirement, change)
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

A delta's problems surface too late: a requirement in the wrong EARS shape is accepted by change delta and only warned by the validate at the end of close, after the archive; and when a delta replaces a value (60 days to 90), the spec's prose (Purpose, Maturity) keeps the old value with no warning. change check, and apply, say both before they land.

## What

- New `lib/delta-advice.js`: `staleProse`, `newEarsFindings`. `lib/change-ops.js`: `deltaAdvice`, `adviceLines`, returned by `addDeltaOps`. `commands/change.js`: printed by delta, check and apply.
- Authoring spec: one requirement, one criterion. cli-reference EN/PT, CHANGELOG.

## Scope boundaries

- Advice only: nothing is rewritten for the author, and no gate fails on it.
- **Documented surface:** n/a — names change delta, check and apply to explain an effect; no command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/authoring/delta.md=469e99ab,52badbd8,d90b5a5b -->
