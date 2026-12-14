# Change 0403-a-capability-nova-nao-fica-com-o-modelo — A new capability does not keep the template's placeholders

- **Status:** applied
- **Applied:** 2026-12-14
- **Date:** 2026-12-14
- **Owner:**
- **Lane:** product (confident; signals: new capability)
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

In the 0.28 x 0.29 comparison `change delta` on a new capability kept the spec template's Realizes (`<product.md success-criteria anchors…>`) and empty Purpose without a word; two agents found them by reading the file, and one hand-edited the delta.

## What

- A new capability's delta that keeps the template's Realizes or empty Purpose is named when written and refused by change check and the close.

## Scope boundaries

- spec-ops.js, change-ops.js, analysis.js and change.js; MODIFIED deltas are unchanged.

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

<!-- doctrina:applied-deltas specs/spec-deltas/delta.md=9d1e5bc2,f5b90abc,d90b5a5b -->
