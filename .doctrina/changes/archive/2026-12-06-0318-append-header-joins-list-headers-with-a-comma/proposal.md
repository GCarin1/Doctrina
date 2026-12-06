# Change 0318-append-header-joins-list-headers-with-a-comma — append-header joins list headers with a comma

- **Status:** applied
- **Applied:** 2026-12-06
- **Date:** 2026-12-06
- **Owner:**
- **Lane:** product
- **Affects specs:** authoring, gates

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

append-header joins list headers (Source, Depends on, Realizes) with a comma, so the Source globs still parse

## What

- append-header joins a list header (Source, Depends on, Realizes) with ", ", skips an item already listed and replaces n/a; prose headers keep "; " (field report P40).

## Scope boundaries

- src/lib/spec-ops.js: LIST_HEADERS in appendHeader
- spec authoring ubiquitous 21 + criterion; cli-reference EN+PT; CHANGELOG
- src/commands/change.js: change fill drops the scaffold boxes the tasks given left empty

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=cb51afbf,74814ec4,fd88fa91,e7c38c12 specs/gates/delta.md=ac8ee96a,e7c38c12 -->
