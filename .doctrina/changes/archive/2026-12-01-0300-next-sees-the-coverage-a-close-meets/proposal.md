# Change 0300-next-sees-the-coverage-a-close-meets — next sees the coverage a close meets

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on; signals: change)
- **Affects specs:** cli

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

next names what the coverage step of a close will refuse for an applied change — the criteria it writes with no proof and the spec file — and keeps that close from next --run; it recommended the same close that had just stopped at coverage

## What

- `lib/coverage-model.js`: `closeCoverageGaps` lists the gated, unproven criteria the close of a change meets, with the criteria it does not write carried (ADR 0034).
- `lib/actions.js`: the applied-change action names them and the spec file, and is not runnable while any remains.

## Scope boundaries

- A change with no delta: its close gates the whole tree, which `next` already reports on its coverage line.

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

<!-- doctrina:applied-deltas specs/cli/delta.md=1576ca31,d17790af,d90b5a5b -->
