# Change 0285-verify-runs-its-own-doctrina-and-refuses-an-empty-test-run — verify runs its own doctrina and refuses a test run that ran nothing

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

verify's checks do not find doctrina when it is not on PATH (a checkout, npx): the specs gate verify --init writes for a repository with no code fails with 'doctrina: not found'. And a test check that ran no test passes green (npm test with zero test files prints '# tests 0' and exits 0). verify runs its checks with its own doctrina first on PATH, and a test check whose output says it ran no test fails.

## What

- `commands/verify.js`: checks run with `withConsoleCli` (this CLI first on PATH); test-shaped checks are teed and an empty run fails.
- `lib/install.js`: a launcher script that runs a CLI's index.js resolves to that package, so doctor sees this install.
- cli-reference EN/PT, CHANGELOG. Gates spec: one requirement, one criterion.

## Scope boundaries

- A check with an expect block keeps its own judgement.
- **Documented surface:** n/a — names verify to explain an effect; no command or flag changes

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

<!-- doctrina:applied-deltas specs/gates/delta.md=83a9c2c3,252f0c6a,d90b5a5b -->
