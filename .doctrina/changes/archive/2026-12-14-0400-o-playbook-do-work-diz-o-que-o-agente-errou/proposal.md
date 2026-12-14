# Change 0400-o-playbook-do-work-diz-o-que-o-agente-errou — The work playbook says what the agents got wrong

- **Status:** applied
- **Applied:** 2026-12-14
- **Date:** 2026-12-14
- **Owner:**
- **Lane:** product (signals: new capability)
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

The 0.28 x 0.29 comparison (Haiku agents) found the work playbook contradicting itself on a new capability (the hint said `spec new`, step 2 says not to), step 1 sending agents to read a ranked spec the request never named, the Risk: high approval said after step 5's "implement", the card format only in `change fill --help`, and ids that spell one word three times.

## What

- The work playbook names change delta for a new capability and reads no unnamed spec in step 1, says a Risk: high approval before its steps, shows the card a tick runs in step 4, and a derived id leaves out words another one already spells.

## Scope boundaries

- work.js, lexicon.js, the work playbook template and its goldens; no gate changes.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=1e07b15f,a3a903c1,01632d52,926c7b33,c3d72021,2eebdada,e00227c0,d90b5a5b -->
