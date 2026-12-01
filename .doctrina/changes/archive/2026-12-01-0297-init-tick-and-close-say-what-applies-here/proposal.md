# Change 0297-init-tick-and-close-say-what-applies-here — init, delivery tick and delivery close say what applies here

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on)
- **Affects specs:** scaffolding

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

Four small mismatches the third dogfood round found: init's Next tells an agent in a repository that already has code to run intake --text, with --from-code only in a parenthesis (every round); delivery tick --na with no box number prints the list as if nothing were wrong; delivery close tells the planner to commit the workspace but not that each repository's code is still uncommitted. init leads with --from-code where there is code, tick --na asks for the boxes, and close names the repositories with uncommitted work.

## What

- `lib/intake-model.js` + `commands/init.js`: the next step for a repository with code. `commands/delivery.js`: --na with no box refuses; close names repositories with uncommitted code. CHANGELOG. Scaffolding spec: one requirement, one criterion.

## Scope boundaries

- delivery close only reports uncommitted code; it commits nothing.
- **Documented surface:** n/a — names init and delivery to explain an effect; no command or flag changes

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

<!-- doctrina:applied-deltas specs/scaffolding/delta.md=763624e9,3e9b64c5,d90b5a5b -->
