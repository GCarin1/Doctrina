# Change 0295-the-delta-flow-says-its-next-step — The delta flow says its next step: guess confirmed, prose edited in place, close resumes

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** chore (confident; signals: comment, already in the spec)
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

Three steps of the delta flow leave the agent to guess: the RANKED GUESS comment of a scaffolded delta asks to be deleted once the capability is confirmed, and agents deleted it by hand in every round although change delta writing ops to that file is the confirmation; the stale-prose advice does not say that prose is fixed by editing the spec itself; and a close that stops after the apply step does not say the delta is already in the spec and that rerunning close resumes.

## What

- `lib/change-ops.js`: the guess comment dropped on change delta; the stale advice wording. `commands/close.js`: the resume line past the apply. CHANGELOG. Authoring spec: one requirement, one criterion.

## Scope boundaries

- **Documented surface:** n/a — names change delta and close to explain an effect; no command or flag changes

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=d49d105c,8391ef35,d90b5a5b -->
