# Change 0311-ops-that-say-what-they-replace — ops that say what they replace

- **Status:** applied
- **Applied:** 2026-12-05
- **Date:** 2026-12-05
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on)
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

a replace op prints the line it takes out and warns when the new text shares almost no words with it; append-header adds to a header, set-header in a delta creates a missing one, cite-criterion marks a criterion proven without retyping it (AEGIS field report P5, P14, P17, P30)

## What

- `lib/spec-ops.js`: replace ops report what they took out (`replaced`); new verbs `append-header` and `cite-criterion`; `set-header` in a delta creates a missing header.
- `lib/delta-advice.js`: `suspiciousSwaps` flags a replace whose new text shares almost no words with the old one.
- `lib/change-ops.js`, `commands/change.js`: `change delta` prints each replaced line, `--cite-criterion` and `--append-header`; the swap warning reaches `change check` and `apply`.

## Scope boundaries

- Replacing by text instead of by number: the number stays the address; the old text is what confirms it.
- `spec set`: it still edits only headers that exist.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=2547daab,9e75fa9f,d3572389,d90b5a5b -->
