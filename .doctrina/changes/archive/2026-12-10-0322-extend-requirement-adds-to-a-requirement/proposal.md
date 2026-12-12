# Change 0322-extend-requirement-adds-to-a-requirement — extend-requirement adds to a requirement

- **Status:** applied
- **Applied:** 2026-12-10
- **Date:** 2026-12-10
- **Owner:**
- **Lane:** product (confident; signals: add, requirement)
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

a delta op that adds an item to the end of a requirement, so a requirement that lists routes is not recopied whole to add one

## What

- extend-requirement <section> <n>: <text> and the flag --extend-requirement add to the end of a requirement without retyping it (field report P14).

## Scope boundaries

- src/lib/spec-ops.js: parse + extendRequirement; src/commands/change.js: flag, help
- delta template example; spec authoring requirement + criterion; cli-reference EN+PT; CHANGELOG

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=75db33e7,8e9c5e5b,d90b5a5b -->
