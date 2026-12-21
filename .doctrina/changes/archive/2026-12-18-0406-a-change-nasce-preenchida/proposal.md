# Change 0406-a-change-nasce-preenchida — A change is filled as it is opened

- **Status:** applied
- **Applied:** 2026-12-18
- **Date:** 2026-12-18
- **Owner:**
- **Lane:** product (signals: change)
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

Field report on 0.29.1 (2026-12-18, eight changes in a row): `work` left an empty What and three empty boxes, nothing said so until a `change check` someone had to remember (a change sat hollow for hours), an emptied tasks.md read "no unchecked tasks (already done?)", and edits in a CRLF repository came back LF.

## What

- work writes What, Scope and tasks as it opens a change; an empty tasks.md fails the check; change fill keeps CRLF.

## Scope boundaries

- work.js, change.js, analysis.js; no other gate changes.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=ddc127d4,b9c19bfe,c2c1f522,d90b5a5b specs/gates/delta.md=991be6d7,7c732c46,d90b5a5b -->
