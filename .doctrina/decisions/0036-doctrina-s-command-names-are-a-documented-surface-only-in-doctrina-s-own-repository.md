# ADR 0036 — Doctrina's command names are a documented surface only in Doctrina's own repository

- **Status:** accepted
- **Date:** 2026-12-02
- **Deciders:** maintainer, from the round-5 dogfood
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/docs-impact.js`, `packages/doctrina-cli/test/comandos-do-doctrina-sao-do-doctrina.test.js`
- **Landed:** —

## Context

The docs gate of `close` asks for documentation when a change names a
command, a flag, an exit code or a surface the project declares. The command
names it knew were Doctrina's own catalog. In Doctrina's repository that is
right: those commands are what its documentation describes. In a project
that uses Doctrina, a proposal saying "`doctrina verify` runs real checks"
names a tool, not something the project documents. In the round-5 dogfood
that line stopped a close at the docs gate, and the only way through was to
declare `Documented surface: n/a`, for a surface the project never had.

## Decision

Doctrina's command names are a documented surface only in Doctrina's own
repository — a project whose root or `packages/doctrina-cli/` package is
named `doctrina-cli`. Everywhere else they signal nothing. What a project
declares as its surface (its contracts' ports, environment, wiring,
selectors and interfaces) still signals everywhere, as before.

## Alternatives considered

1. Keep the catalog everywhere and rely on `Documented surface: n/a` — a
   declaration asked for every change that mentions the tool it runs.
2. A config flag to turn the catalog off — a setting every adopting project
   would need, to opt out of a rule that never applied to it.

## Consequences

**Positive**

- An adopting project's docs gate fires only on its own surface.

**Negative**

- A fork of Doctrina under another package name loses the command signals
  until its package is named `doctrina-cli` or it declares the commands as
  surface.

**Neutral**

- The changelog gate reads the same signals and follows the same rule.
