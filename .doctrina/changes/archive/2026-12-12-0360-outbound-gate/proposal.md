# Change 0360-outbound-gate — Nothing leaves the machine by the agent's hand unless every change is closed and verify is green

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** safeguards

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

The hook let `gh pr create` and `git push` through in any state. Up to a
push everything is reversible; after it, other people see the work. A
pull request opened by the agent over a red verify should be something a
person decided, not something that happened.

## What

- The guard hook puts a push, a pull request, a release or a publish (and the project's guard.outbound commands) to the person unless no change is open and the last verify passed on the code as it is, naming what is missing.

## Scope boundaries

- packages/doctrina-cli/src/lib/secret-guard.js, src/commands/guard.js, docs, changelog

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=96101dc1,1e270047,d90b5a5b -->
