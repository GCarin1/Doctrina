# Change 0314-commands-find-the-project-above — commands find the project above

- **Status:** applied
- **Applied:** 2026-12-05
- **Date:** 2026-12-05
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on)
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

a project command run below the project root runs at the nearest .doctrina/ above it, within the same repository, and says so — the session hook's prime answered not a Doctrina project from apps/desktop after a compaction (AEGIS field report P29)

## What

- `src/index.js`: `projectRootAbove` finds the nearest `.doctrina/` above the current directory, stopping at the repository root (`.git`) or a workspace root; a project command chdirs there and notes it on stderr. `init`, `workspace`, `delivery`, `ui` and `help` are left where they run.

## Scope boundaries

- A directory that holds its own `.git` and no `.doctrina/`: it is another repository, never searched past.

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

<!-- doctrina:applied-deltas specs/cli/delta.md=3b9b1bfc,ac2a7e21,d90b5a5b -->
