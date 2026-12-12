# Change 0353-preflight-affects-and-questions — the close asks whether Affects agrees with the deltas and names open questions to the human

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product
- **Affects specs:** spec-deltas, authoring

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

the study branch's adversary review found an Affects specs line that disagrees with the deltas and open questions left in a proposal, but only when someone ran it; and small decisions went unrecorded when an ADR cost five sections

## What

- Affects-vs-deltas refusal in the shared preflight; open questions listed by check and named in the close's Tell-the-human line; decision new --light.

## Scope boundaries

- src/lib/close-preflight.js, src/commands/change.js, src/commands/close.js, src/commands/decision.js, .doctrina/templates/decision-light.md.template, docs, test, CHANGELOG.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=93254bb1,1e07b69d,d90b5a5b specs/spec-deltas/delta.md=90c79ab4,0355d7f7,d90b5a5b -->
