# Change 0405-o-coverage-diz-o-que-leu — The coverage refusal says what Implementation it read

- **Status:** applied
- **Applied:** 2026-12-14
- **Date:** 2026-12-14
- **Owner:**
- **Lane:** product (signals: spec)
- **Affects specs:** gates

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

Re-running the contradictory-tests scenario on 0.29.1, a Haiku agent wrote a bare `Implementation: planned` in its new capability's delta and could not tell why the close still asked for "planned — <why>": the refusal never said what it had read.

## What

- The coverage refusal names what each spec's Implementation reads once the delta lands, and that a bare planned defers nothing.

## Scope boundaries

- close-preflight.js only; the gate decides as before.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=93451cce,3b83830e,d90b5a5b -->
