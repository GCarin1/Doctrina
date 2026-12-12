# Change 0278-the-spec-template-cites-no-placeholder-proof — The spec template cites no placeholder as proof

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: add, spec, definir)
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

The spec template's example criterion cites a placeholder as proof (verified by `path/to/test`): agents copy the shape and write verified by `a definir`. The template writes the criterion with no citation, says to add one only once the test exists, shows the Portuguese EARS forms and the Source header, and the scaffold warning gives the same advice.

## What

- `.doctrina/templates/spec.md.template`: the criterion without citation, the advice, the Portuguese EARS forms, the Source header.
- `lib/validation-model.js`: the scaffold warning's advice. `lib/actions.js`: `coverage-unproven`, so next recommends what doctor warns about.
- Authoring spec: one requirement, one criterion. CHANGELOG.

## Scope boundaries

- Existing specs keep their criteria; only new scaffolds change.
- **Documented surface:** n/a — names spec new, validate and next to explain an effect; no command or flag changes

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=37fad392,71086c45,d90b5a5b -->
