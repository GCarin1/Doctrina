# Change 0308-doctrina-commands-are-doctrinas-surface — doctrina commands are doctrina's surface

- **Status:** applied
- **Applied:** 2026-12-02
- **Date:** 2026-12-02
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

the docs gate reads Doctrina's own command names as a documented surface only in Doctrina's own repository; in a project that uses Doctrina, citing doctrina verify in a proposal is a mention of a tool, not a surface the project documents

## What

- `lib/docs-impact.js`: `isDoctrinaItself`; the command-name signal is read only when it holds.
- ADR 0036. The tests that prove Doctrina's own docs gate declare their fixture as the `doctrina-cli` package.

## Scope boundaries

- The project's declared surface (contracts) signals as before, everywhere.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=f48e9c55,ac5ca750,d90b5a5b -->
