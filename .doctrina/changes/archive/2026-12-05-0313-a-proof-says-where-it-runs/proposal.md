# Change 0313-a-proof-says-where-it-runs — a proof says where it runs

- **Status:** applied
- **Applied:** 2026-12-05
- **Date:** 2026-12-05
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on)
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

a criterion's proof says where it runs — (on windows), (needs ENV) — and coverage says it was not run here; a verify check declares on and needs, lists what it did not run and fails when its environment is missing; a proof git ignores is refused (AEGIS field report P15, P18, P19, P26, P28, P35)

## What

- `lib/coverage-model.js`: `proofConditions` reads "(on …)" and "(needs …)" on a citation; covered rows carry them; `ignoredProof` turns a covered row whose cited file git ignores into "unguarded".
- `commands/coverage.js`: says a proof was not run here, and counts them in the summary.
- `commands/verify.js`: checks declare "on" and "needs"; the summary lists what was not run here; help documents both.
- `SECURITY.md` lists `git check-ignore`. ADR 0038.

## Scope boundaries

- Waiting for a CI result inside the close: the CLI does not reach the network.
- An unannotated proof that only runs elsewhere still reads as run here; the annotation is the author's.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=41879e9e,75d3c1ec,5c8415ca,4d91f20d,d90b5a5b -->
