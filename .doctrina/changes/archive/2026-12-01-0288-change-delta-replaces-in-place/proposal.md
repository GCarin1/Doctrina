# Change 0288-change-delta-replaces-in-place — change delta replaces a requirement or a criterion in place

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

change delta only appends: an agent that changes a requirement (60 to 90 days) hand-edits the ops block to replace-requirement, and replace-criterion exists but appears nowhere in change --help, so agents removed and re-appended the criterion, renumbering it. change delta takes --replace-requirement and --replace-criterion, and the help lists every op verb.

## What

- `commands/change.js`: the two flags, the usage line, the replace-criterion example. cli-reference EN/PT, CHANGELOG. Authoring spec: one requirement, one criterion.

## Scope boundaries

- The ops grammar is unchanged: replace-criterion already existed.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=9f83e910,804c67a1,d90b5a5b -->
