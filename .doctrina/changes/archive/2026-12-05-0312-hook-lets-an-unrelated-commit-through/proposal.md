# Change 0312-hook-lets-an-unrelated-commit-through — hook lets an unrelated commit through

- **Status:** applied
- **Applied:** 2026-12-05
- **Date:** 2026-12-05
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on; signals: change)
- **Affects specs:** scaffolding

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

the pre-commit hook lets through a commit that stages nothing under .doctrina/ — it validates without restaging the index, so a fix can be committed while a change is open; a commit that stages .doctrina/ is checked as before (AEGIS field report P2, P25)

## What

- `.doctrina/templates/hooks/pre-commit.sample`: a commit that stages nothing under `.doctrina/` exits 0 with a note, before any rebuild or restage.
- Docs (EN/PT) and a test that commits a CI fix with a change open, then stages the index alone and is refused.

## Scope boundaries

- A commit that stages part of `.doctrina/`: checked as before (validate --fix, then the staged-tree check).
- Hooks already installed in a clone: they are the clone's; `doctrina hooks install --force` takes the new one.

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

<!-- doctrina:applied-deltas specs/scaffolding/delta.md=b8b82559,e03e542d,d90b5a5b -->
