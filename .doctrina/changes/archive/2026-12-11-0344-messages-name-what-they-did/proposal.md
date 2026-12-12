# Change 0344-messages-name-what-they-did — messages name what they did and the command that fixes it

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:**
- **Lane:** chore (signals: comment)
- **Affects specs:** delivery, templates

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

delivery tick 2 answered 'ticked 1 Release box'; coverage printed the template's 'planned — <why>' instead of the spec's header; change check failed an unwritten What and scaffold tasks without naming change fill; the EARS shapes, Portuguese included, were only in the comment of the spec already written

## What

- delivery tick names box numbers; coverage quotes the spec's own deferral header; change check names change fill; the bootstrap playbook and spec new / change delta help show EARS shapes in en and pt, and the playbook's spec new line carries --status active.

## Scope boundaries

- src/commands/delivery.js, src/commands/coverage.js, src/lib/analysis.js, src/commands/spec.js help, .doctrina/templates/playbooks/bootstrap.md.template, bootstrap golden, tests, CHANGELOG.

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

<!-- doctrina:applied-deltas specs/delivery/delta.md=d407519b,547bebe2,e7c38c12 specs/templates/delta.md=3f8046ec,a68911c8,d90b5a5b -->
