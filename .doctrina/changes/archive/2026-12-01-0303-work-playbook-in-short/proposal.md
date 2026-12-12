# Change 0303-work-playbook-in-short — work playbook in short

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: declare, change)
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

the work playbook opens with a five-line In short summary, puts change delta before the hand-written delta, and says no task applies the delta; the bootstrap playbook tells a specs-only repository to declare Implementation planned with where the code lives; the absorb playbook says the close carries the baseline gaps

## What

- `.doctrina/templates/playbooks/work.md.template`: an In short block; step 3 offers `change delta` first; step 4 says no task applies the delta.
- `commands/work.js`: the step-3 intro no longer ends on a colon that pointed at the hand format.
- `bootstrap.md.template`: a specs-only repository declares `Implementation: planned — <where the code lives>`; `absorb.md.template`: `spec set --implementation auto`, and the close carries the baseline gaps.
- The playbook goldens are re-captured.

## Scope boundaries

- The steps themselves and their order are unchanged; the summary repeats them.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=2bbb495a,98b2fc0e,d90b5a5b -->
