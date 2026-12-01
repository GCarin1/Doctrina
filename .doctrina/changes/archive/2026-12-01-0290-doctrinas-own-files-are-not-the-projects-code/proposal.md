# Change 0290-doctrinas-own-files-are-not-the-projects-code — Doctrina's own files are not the project's code

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain)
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

The files Doctrina itself writes read as the project's code: intake --from-code counts .claude/ (the adapter init just wrote) under 'Where the code is', and the close's review lists .claude/commands/*.md and AGENTS.md as changed files that belong to no capability. And with no conventional root the inventory says 'none — derive areas from the top-level folders' without naming them. The inventory and the review leave Doctrina's own adapter files out, and the areas line names the top-level folders that hold code.

## What

- `lib/code-inventory.js`: adapter folders skipped; the areas fallback names folders. `commands/review.js`: Doctrina's own files are not source.
- CHANGELOG. Authoring spec: one requirement, one criterion.

## Scope boundaries

- **Documented surface:** n/a — names intake and review to explain an effect; no command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each affected criterion cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] as declared debt (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/authoring/delta.md=140685d4,c7773fc0,d90b5a5b -->
