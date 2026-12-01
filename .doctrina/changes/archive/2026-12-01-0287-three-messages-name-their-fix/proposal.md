# Change 0287-three-messages-name-their-fix — Three messages name their fix: index drift, planned with no note, no intent anchors

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain; signals: spec)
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

Three messages every dogfood run hit do not lead to the fix: the index drift error after a spec is edited by hand does not say which field moved; the active-but-planned warning does not give the spec set command; and next keeps recommending [SC1] anchors when the intake states no success criterion, with no way to answer it — even after every spec declares Realizes: n/a.

## What

- `lib/validation-model.js`: drift names fields; the planned warning gives `spec set`. `lib/actions.js`: the anchor recommendation is answerable. `commands/spec.js`: `--realizes`.
- Bootstrap playbook (and its golden), cli-reference EN/PT, CHANGELOG. Validation spec: one requirement, one criterion.

## Scope boundaries

- validate stays read-only: the drift is still an error, fixed by `validate --fix`.

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each affected criterion cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] as declared debt (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/validation/delta.md=01f3e27e,af9965dd,d90b5a5b -->
