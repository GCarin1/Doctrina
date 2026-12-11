# Change 0342-delta-says-what-the-close-will-say — change delta says at the write what the close will say

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** spec-deltas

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

change delta said 'applies cleanly' over an append-header that left Implementation 'partial; …', which validate refused after the archive; its EARS warning named the spec and no op; a [verified] criterion citing a path without backticks or a file not yet written was accepted in silence

## What

- append-header on Status/Implementation joins the note and refuses a state; the EARS advice names section, number and the replace op; a [verified] criterion with no backticked path or a missing file is named when the delta is written; change delta --help shows each EARS shape (en, pt).

## Scope boundaries

- src/lib/spec-ops.js, src/lib/delta-advice.js, src/lib/change-ops.js, src/commands/change.js help, a test, CHANGELOG.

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

<!-- doctrina:applied-deltas specs/spec-deltas/delta.md=5b801295,64bc926a,dabab899,ab176dde,d836dc92,d90b5a5b -->
