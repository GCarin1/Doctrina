# Change 0387-card-resolves-requirement-ids — The card resolves the requirement ids it names

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product (confident; signals: requirement, spec)
- **Affects specs:** workspace, insight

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

Dogfood 8, item 13. The workspace run's card said `Requirement: carrinho-total-R2`, and the spec slice printed under it lists requirements as bullets without ids; the executor could not tell which line it was implementing.

## What

- The card resolves the requirement and criterion ids its lines name; parseRequirements moves to lib/requirements.js.

## Scope boundaries

- task-card resolveIds, lib/requirements.js (moved from show.js), insight Source header; docs EN/PT; CHANGELOG.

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

<!-- doctrina:applied-deltas specs/insight/delta.md=b4437a2a specs/workspace/delta.md=7320c445,230e32b2,d90b5a5b -->
