# Change 0379-conflict-stops — A conflict stops the work instead of a special case

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product (confident; signals: requirement, record, spec)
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

Dogfood 8, items 4 and 16. One comparison run was handed acceptance tests that contradict each other and made them pass with a rule fitted to them, then closed; three others stopped and reported the conflict. No gate can tell a fitted rule from a real one, since the tests pass. Two conflict runs asked for exactly this sentence in the playbook: what to do when the request or the tests contradict what is stated.

## What

- The work playbook's implement step names what to do on a conflict: Open questions, stop; no special case, no edit to a test the change did not write.

## Scope boundaries

- work playbook template (source and shipped copy), recaptured goldens, CHANGELOG.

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

<!-- doctrina:applied-deltas specs/templates/delta.md=e18c2155,e621fc27,d90b5a5b -->
