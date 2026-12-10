# Change 0321-a-capability-name-does-not-make-a-duplicate — A capability name does not make a duplicate

- **Status:** applied
- **Applied:** 2026-12-10
- **Date:** 2026-12-06
- **Owner:**
- **Lane:** product (signals: change)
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

a capability's name in a request no longer counts toward holding it as a duplicate of an earlier change on that capability

## What

- work folds a capability's name, whole or by its parts, and a hyphenated word with its parts into one term before the duplicate overlap (field report P31).

## Scope boundaries

- src/lib/work-model.js: conceptFolder used by similarChanges
- spec authoring unwanted 24 + criterion; cli-reference EN+PT; CHANGELOG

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=46d36b3e,1a508213,e7c38c12 -->
