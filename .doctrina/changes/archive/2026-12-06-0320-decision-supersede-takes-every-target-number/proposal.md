# Change 0320-decision-supersede-takes-every-target-number — decision supersede takes every target number

- **Status:** applied
- **Applied:** 2026-12-06
- **Date:** 2026-12-06
- **Owner:**
- **Lane:** product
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

decision supersede takes more than one target numbers, so one decision replaces two in one ADR

## What

- decision supersede takes every leading number as a target (0003 0005 or 0003,0005), checks each before writing, and gives the successor the union of their scopes (field report P39).

## Scope boundaries

- src/commands/decision.js: decisionSupersede with more than one target, help
- spec authoring event 14, 53, unwanted 12 + criterion; cli-reference EN+PT; CHANGELOG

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=5c2c040a,d589c388,41010cef,35782454,d90b5a5b -->
