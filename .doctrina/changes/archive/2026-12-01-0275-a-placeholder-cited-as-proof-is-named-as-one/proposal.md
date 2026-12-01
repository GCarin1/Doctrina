# Change 0275-a-placeholder-cited-as-proof-is-named-as-one — A placeholder cited as proof is named as one

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: definir)
- **Affects specs:** gates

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

A criterion whose proof is a placeholder (verified by `a definir`, `TBD`, `TODO`, pendente) is reported as bare with advice to cite a file; the honest state is [unverified] with no citation. Name the placeholder in coverage and validate and say to mark the criterion [unverified] until a test or check proves it.

## What

- `lib/criteria.js`: `placeholderEvidence`. `lib/coverage-model.js` carries it on a bare row; `commands/coverage.js` names it; `lib/validation-model.js` warns once per criterion with the remedy.
- Gates spec: one requirement, one criterion. cli-reference EN/PT, CHANGELOG.

## Scope boundaries

- A placeholder stays a warning, never an error: `coverage --strict` already fails on a bare criterion.
- **Documented surface:** n/a — names coverage and validate to explain an effect; no command or flag changes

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

<!-- doctrina:applied-deltas specs/gates/delta.md=df592a1b,37719a7c,d90b5a5b -->
