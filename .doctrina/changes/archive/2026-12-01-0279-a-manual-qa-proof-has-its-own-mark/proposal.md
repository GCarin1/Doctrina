# Change 0279-a-manual-qa-proof-has-its-own-mark — A manual QA proof has its own mark

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain)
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

A criterion proven by a manual QA run has no honest mark: [verified] needs a test, [inspected] means reading a file, so a QA reference leaves every criterion deferred or bare. A [manual] mark cites a manual verify check (verify:<check>) and counts as covered once that check is signed off; unsigned, coverage names it with the sign-off command.

## What

- `lib/spec-ops.js`: `manual` in `CRITERION_MARKS`. `lib/coverage-model.js`: `classifyManual` reads verify.json's manual checks and their sign-offs. `commands/coverage.js`: the manual rows and counts.
- Spec template, cli-reference EN/PT, CHANGELOG. Gates spec: one requirement, one criterion.

## Scope boundaries

- A sign-off is still recorded by `verify --signoff`; nothing here runs a QA procedure.
- **Documented surface:** n/a — names coverage, verify and spec set to explain an effect; no command or flag changes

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

<!-- doctrina:applied-deltas specs/gates/delta.md=35f880bc,3fb32928,d90b5a5b -->
