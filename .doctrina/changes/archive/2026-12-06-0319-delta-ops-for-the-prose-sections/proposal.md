# Change 0319-delta-ops-for-the-prose-sections — Delta ops for the prose sections

- **Status:** applied
- **Applied:** 2026-12-06
- **Date:** 2026-12-06
- **Owner:**
- **Lane:** product (signals: spec)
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

delta ops for the prose sections of a spec — append-section and replace-section, for Purpose and Out of scope — so a delta never needs a hand edit of the spec

## What

- Delta ops for prose sections: append-section and replace-section <Heading>: <text>, flags --append-section/--replace-section on change delta; the stale-prose advice names the op that fits (field report P38).

## Scope boundaries

- src/lib/spec-ops.js: parse + sectionOp
- src/commands/change.js: flags and help; src/lib/change-ops.js: stale advice remedy; src/lib/delta-advice.js: a section rewrite is no swap
- templates: spec-delta and work playbook (goldens re-captured); docs cli-reference EN+PT; CHANGELOG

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=ac9f7aca,cbe5aca5,d90b5a5b -->
