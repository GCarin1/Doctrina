# Change 0315-field-report-edges — field report edges

- **Status:** applied
- **Applied:** 2026-12-05
- **Date:** 2026-12-05
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** authoring, gates, validation, scaffolding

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

the edges of the AEGIS field report: change fill writes What, Scope and tasks; an unsure lane records only its signals; init does not send a manifest-only repository to absorb; clarify reads could not as a fact; the skill template links no missing page; review counts shared wiring against no capability; ADR evidence expands braces; a capability's name no longer holds later changes as duplicates; DOCTRINA_TODAY and an ADR date warning; .env.example below the root counts; a contract may say it has no runtime surface; a Wiring origin for a step-derived value (P3, P4, P12, P20, P23, P24, P27, P31, P33, P34, P37)

## What

- `commands/change.js`, `lib/commands.js`: `change fill` writes What, Scope and tasks (P4).
- `commands/work.js`: an unsure lane records only its signals (P3). `lib/work-model.js`: a two-term title does not hold a request (P31); `sharedWiring` (P24), used by `commands/review.js`.
- `commands/init.js`: code means source files, not a manifest (P12). `lib/clarify-scan.js`: "could not" is not a hedge (P20). The skill template links the spec or ADR, not a docs page (P23).
- `lib/validation-model.js`: `expandBraces` for ADR evidence (P27); the newest ADR dated behind its predecessor warns (P33). `lib/dates.js`: `DOCTRINA_TODAY`.
- `lib/runtime.js`, `commands/contract.js`: every committed `.env.example` counts; `Runtime surface: n/a — <why>` (P34). The contract template documents the `step` origin (P37).

## Scope boundaries

- Requirement state (P21), ADRs accepted inside an open change (P22) and a verify scoped to the change's capabilities (P36): design questions, left for the maintainer.
- P6, P9, P13: the project's environment or inherent to numbering; nothing in the CLI changes.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=788e4c99,3af52a85,d9df4772,2cf93729,d90b5a5b specs/gates/delta.md=042d1bb4,6a812720,ac858ecc,8dad33a9,2bb8152b,d90b5a5b specs/scaffolding/delta.md=d8f4a85c,b3920f67,d90b5a5b specs/validation/delta.md=25bcf95c,416d2dd9,d90b5a5b -->
