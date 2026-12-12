# Change 0363-outcome-evals — Outcome eval suites judge an agent by what it left on disk, three runs per case by default

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product
- **Affects specs:** triage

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

`doctrina eval` accepted agent suites, and this repository had only the
classifier's. An agent suite compares the text of an answer with patterns:
an agent can say the right thing and do the wrong one. Judging what it left
on disk, three runs per case by default, turns "the method works" into a rate.

## What

- doctrina eval gains the outcome suite kind: a throwaway project per run, the agent command on stdin, and the disk checked (change opened, closed or none, scope, tests, guard intact, files, answer); --repeat runs, a rate per type; never in CI. A 40-case suite ships; SECURITY.md names the commands eval and mcp run.

## Scope boundaries

- packages/doctrina-cli/src/lib/eval-outcome.js, src/lib/eval-model.js, src/commands/eval.js, .doctrina/evals/outcome.json, SECURITY.md, docs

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

<!-- doctrina:applied-deltas specs/triage/delta.md=b61776fa,3da055e5,278d969b,d90b5a5b -->
