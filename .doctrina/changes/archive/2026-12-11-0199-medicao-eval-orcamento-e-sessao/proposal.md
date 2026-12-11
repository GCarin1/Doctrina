# Change 0199-medicao-eval-orcamento-e-sessao — Behaviour is measured, not assumed

- **Status:** applied
- **Applied:** 2026-12-11
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:** doctrina maintainers
- **Lane:** product
- **Affects specs:** evaluation, authoring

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

A rule added to AGENTS.md, a playbook line or a change to the lane
classifier changes what an agent does, and nothing in the repository can
see it: the unit tests prove the CLI, not the behaviour the CLI teaches.
The always-on read (AGENTS.md plus the primer) also grows a sentence at a
time with no ceiling, and how a session spends its tokens is invisible.

## What

- New `evaluation` capability and spec.
- `doctrina eval [<suite>...]` with `--min`, `--agent`, `--verbose`:
  deterministic `triage` suites and blind `agent` suites in
  `.doctrina/evals/`.
- `doctrina context --meter` over scenarios in `.doctrina/budgets.json`.
- `doctrina metrics --session <file>`: a metadata-only session audit.
- This repository ships a 64-case triage suite (positive, limit and
  attack cases, English and Portuguese) and declares its budgets; both run
  in `verify` and in CI.
- `change apply` writes only the body of a CRLF ADDED delta (found while
  closing this change: the whole delta, headers and template comment
  included, was written as the spec), and drops the template's body
  marker from every ADDED delta (`authoring` spec).

## Scope boundaries

- The lane classifier itself is unchanged; the suite records its current
  score (58 of 64) as the floor to hold, and the six misses as the backlog.
- No model is called by the CLI: an agent suite runs the command the
  project names.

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

None.
