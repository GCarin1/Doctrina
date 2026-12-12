# Change 0371-skill-gain — A skill stays when it proves a gain: eval --skill measures it with and without

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product
- **Affects specs:** skills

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

Any skill was accepted; this repository has 24 and none has a measured
gain. One more skill looks free and is not: it takes context and competes
for attention. A library that knows which of its skills work can stay
small.

## What

- eval --skill runs a skill's outcome cases with and without the skill, comparing pass rate and tokens, and keeps the verdict; skill list marks gain, no gain or not measured; doctor names the skills with no gain.

## Scope boundaries

- packages/doctrina-cli/src/lib/skill-gain.js, src/lib/eval-outcome.js, src/commands/eval.js, src/commands/skill.js, src/commands/doctor.js, src/lib/gates.js, docs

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

<!-- doctrina:applied-deltas specs/skills/delta.md=39f6e5c1,b68aa27f,e0725f0c,d90b5a5b -->
