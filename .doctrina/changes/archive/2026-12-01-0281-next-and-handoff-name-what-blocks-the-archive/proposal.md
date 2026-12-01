# Change 0281-next-and-handoff-name-what-blocks-the-archive — next and handoff name what blocks the archive

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain; signals: change)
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

next and handoff say a change is ready (tasks 3/3 checked, applied but not archived) while the close refuses its archive over unmet Verification boxes in proposal.md; the reason is found only by running change check or the close. next and handoff name the archive blockers.

## What

- `lib/actions.js`: the applied change's action names `checkTransition(archive)` blockers; the ready one counts unmet Verification items. `lib/snapshot.js`: `verificationOpen`. `lib/views.js`: the handoff lists them.
- Insight spec: one requirement, one criterion. CHANGELOG.

## Scope boundaries

- The archive gate itself is unchanged.
- **Documented surface:** n/a — names next, handoff and close to explain an effect; no command or flag changes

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

<!-- doctrina:applied-deltas specs/insight/delta.md=0975f3a7,0032fa0b,d90b5a5b -->
