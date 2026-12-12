# Change 0277-a-repository-with-no-code-closes-a-change — A repository with no code closes a change

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: build, change)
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

A repository with no code (a QA/product reference) cannot close a change: verify --init writes an example check that exits 1, and with no verify.json the close skips its build gate while the proposal's Automated checks box still blocks the archive with no hint. In a repository with no code, verify --init declares a gate that checks the specs (doctrina validate, doctrina clarify --all), and the archive blocker names the remedy.

## What

- `lib/code-inventory.js`: `holdsNoCode`. `commands/verify.js`: the specs gate for a repository with no code, run through `doctrinaRunner`.
- `lib/gates.js`: the verification blocker names `verify --init` when the Automated checks box waits on no gate.
- Gates spec: one requirement, one criterion. cli-reference EN/PT, CHANGELOG.

## Scope boundaries

- A repository with code and no recognised build keeps the fail-closed example.
- **Documented surface:** n/a — names verify, validate and clarify to explain an effect; no command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/gates/delta.md=86322168,7e8b34ab,d90b5a5b -->
