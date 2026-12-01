# Change 0273-the-ears-check-reads-portuguese-requirements — The EARS check reads Portuguese requirements

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: requirement, spec, deve)
- **Affects specs:** validation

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

The EARS check reads only English keywords: a spec written in Portuguese (O sistema deve…, Quando…, Enquanto…, Onde… pode…, não deve…) gets a warning on every requirement. Accept the Portuguese EARS forms beside the English ones and say the warning in the spec's language.

## What

- `lib/ears.js`: the Portuguese forms beside the English ones (modal, triggers, prohibition, optional), with Unicode word edges; warnings in PT or EN by `language` or by the spec's words.
- `lib/validation-model.js`: passes the project's language.
- Validation spec: one requirement, one criterion. Glossary EN/PT.

## Scope boundaries

- Section headings stay the template's English (`### Event-driven`…); the `## Requirements (EARS)` heading is unchanged.
- **Documented surface:** n/a — names validate to explain an effect; no command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/validation/delta.md=2df1e617,6fbcf909,d90b5a5b -->
