# Change 0294-the-examples-follow-the-rules-they-teach — The examples follow the rules they teach

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on; signals: change)
- **Affects specs:** templates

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

The examples contradict the rules they teach: every ops example (the delta template, the work playbook, change --help, spec-ops) shows 'append-criterion [unverified] new signal — verified by test/x', an unverified criterion citing proof, while the spec template says unverified criteria cite nothing; replace-criterion is missing from the delta template, so agents removed and re-appended; and the absorb playbook asks for Open questions that product.md has no section for.

## What

- Delta template, work playbook (and goldens), change --help, spec-ops comment, product.md template. CHANGELOG. Templates spec: one requirement, one criterion.

## Scope boundaries

- **Documented surface:** n/a — names change --help to explain an effect; no command or flag changes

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

<!-- doctrina:applied-deltas specs/templates/delta.md=b118b290,3f9bc4b4,d90b5a5b -->
