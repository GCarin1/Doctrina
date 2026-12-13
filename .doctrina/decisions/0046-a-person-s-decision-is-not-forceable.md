# ADR 0046 — A person's decision is not forceable

- **Status:** accepted
- **Date:** 2026-12-13
- **Deciders:** maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/person-decisions.js`, `packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js`
- **Landed:** —

<!--
A light ADR (`doctrina decision new --light`): a decision small enough that
an alternatives list and a long consequences section would be ceremony. It
is still an ADR — numbered, immutable once accepted, superseded rather than
edited. Cite its Evidence in backticks once it is implemented, or write
"n/a — <why>".
-->

## Context

`--force` archives past a gate and records the gap, which is right for a check
a tool makes. Four points are something else: the approval of a high-risk
plan, its adversarial review, a finding whose reproduction fails, and a task
stopped after repeated failures. They exist because a person has to look. One
flag took all four, so an agent closed an unapproved high-risk change by
itself, and the record said no approval was required.

## Decision

`--force` waives a check and never a person's decision. The gate map marks the
decision gates `person: true`; `close`, `change archive` and, for the
approval, `change apply` refuse them with or without the flag. The way through
is the command that records the decision, or an exception: `--force --reason
"<why>"` in an interactive terminal, kept in the change's `receipts.json` for
the plan it was given on and named in the ledger and the dossier. The agent
hook denies an agent's own exception.

## Consequences

An agent that meets one of these points stops and tells the person, on every
path to the archive. A pipeline with no terminal cannot waive them; it records
the decision before the run. The check is a terminal, not a signature: a
process that fakes one, or edits `receipts.json` outside the agent hook, gets
past it, as ADR 0043 says of receipts.
