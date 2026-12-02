---
name: a-gate-asks-only-what-belongs-to-the-change
description: "Scope every gate to what the change wrote and what the project owns, so a close never fails over debt it inherited, tooling it uses, or files that are not the project's code. Use when: The task adds or changes a gate, a check inside `close`, a coverage or docs rule, or code that decides which specs, criteria, files or names a check reads."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/a-gate-asks-only-what-belongs-to-the-change.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — a-gate-asks-only-what-belongs-to-the-change

## When to use this skill

- A gate reads a set (criteria, files, command names, specs) and fails if
  any member is wrong.
- A dogfood run stopped a close over something the change never touched.
- A rule written for Doctrina's own repository runs in adopting projects.

## Why

A gate that fails over what the change did not do is routinely forced, and
a gate that is routinely forced stops being a gate. Every case found by the
dogfood rounds:

- the first change on an absorbed spec did not close until it proved the
  baseline criteria the absorb left `[unverified]` on purpose — three of
  six runs; one flipped a mark to pass (change 0299, ADR 0034: unproven
  criteria the change does not write are carried).
- a project that uses Doctrina was asked to document `doctrina verify`
  because its proposal mentioned it (change 0308, ADR 0036: Doctrina's
  command names are a surface only in Doctrina's own repository).
- a repository with no code had no way to close a change (change 0277).
- `.claude/`, `.cursor/` and `.agents/` were read as the project's code
  (change 0290).
- one deferred spec blocked every unrelated close (ADR 0014: scope by the
  touched capabilities).

## Procedure

1. **Write down the gate's set and its owner.** For each member, can THIS
   change have caused it to be wrong? If not, it is not this gate's to fail.
2. **Narrow by what the change wrote**: its deltas' capabilities, then the
   criteria its ops append, replace or re-mark (`criteriaWritten` in
   `lib/coverage-model.js`). A delta with no ops writes the whole spec.
3. **Narrow by what the project owns**: its declared surface (contracts),
   its code (spec `**Source:**`), never the tooling it runs or the agent
   folders an adapter writes.
4. **Show what you left out, never hide it**: carried criteria print as
   `carried`, deferred ones as `deferred`, counted apart in the summary.
5. **Keep false claims gated wherever they sit**: a citation that does not
   resolve fails even in a carried criterion — a broken claim is not a gap.
6. **Leave the unscoped view whole**: `coverage --strict` run by hand
   carries nothing.
7. Test both sides: the scoped close passes with the inherited gap shown,
   and fails on a gap the change itself wrote, naming the file.

## Anti-patterns

- Teaching agents to declare their way past a false positive (`Documented
  surface: n/a`, `--force`) when the gate had what it needed to know.
- Scoping by deleting from the report — the person loses sight of the debt.
- A rule that is right in this repository applied unchanged to every
  project that installs the CLI.

## Related material

- ADR 0014, ADR 0034, ADR 0036.
- Skill `a-remedy-follows-the-kind-of-directory`.
- Changes 0277, 0290, 0299, 0308.
