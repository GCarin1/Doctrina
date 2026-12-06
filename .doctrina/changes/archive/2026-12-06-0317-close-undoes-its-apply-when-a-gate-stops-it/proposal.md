# Change 0317-close-undoes-its-apply-when-a-gate-stops-it — Close undoes its apply when a later gate stops it

- **Status:** applied
- **Applied:** 2026-12-06
- **Date:** 2026-12-06
- **Owner:**
- **Lane:** product
- **Affects specs:** gates, authoring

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

the close undoes its own apply when a later gate stops it, so a verify or E2E failure after the apply leaves the specs as they were

## What

- When a step from the apply up to the archive stops `doctrina close`, the close restores every file its apply wrote (target specs, proposal, tasks, index) and names them; the next close starts from the same tree (ADR 0039).

## Scope boundaries

- src/lib/apply-undo.js (new): snapshotApply, restoreApply
- src/commands/close.js: snapshot before the apply, restore on a stop before the archive, new stop message
- specs gates (event 89 + criterion), authoring (ubiquitous 19, criteria 57, 64); docs gating EN+PT; CHANGELOG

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=70e2148a,7deab954,e50cfbd2,e7c38c12 specs/gates/delta.md=ecd35b1f,86a935cd,d90b5a5b -->
