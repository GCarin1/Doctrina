# Change 0292-optional-steps-and-records-say-so — Optional steps and records say so; a bare criterion shows an example

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain; signals: spec)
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

Three things agents did not know were optional or how to satisfy: the absorb playbook's step 7 asks for a reader that did not write the spec, impossible for an agent working alone, and nothing says what to do then; the proposal's Lane line says 'uncertain' with no word on whether to act on it; and coverage's bare-criterion line says 'cite in backticks' with no example line. Each says what it asks.

## What

- Absorb playbook step 7; `commands/work.js` laneRecord; `commands/coverage.js` bare line. CHANGELOG. Authoring spec: one requirement, one criterion.

## Scope boundaries

- **Documented surface:** n/a — names intake, work and coverage to explain an effect; no command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each affected criterion cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] as declared debt (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/authoring/delta.md=5bb9c1f6,566bb01f,d90b5a5b -->
