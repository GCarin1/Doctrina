# ADR 0040 — The close runs the verify checks of the capabilities its change touches

- **Status:** accepted
- **Date:** 2026-12-10
- **Deciders:** maintainer, from the AEGIS field report (P36)
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/verify-scope.js`, `packages/doctrina-cli/src/commands/verify.js`, `packages/doctrina-cli/src/commands/close.js`, `packages/doctrina-cli/test/verify-do-close-roda-os-checks-das-capabilities.test.js`
- **Landed:** —

## Context

`doctrina close` ran every check of `verify.json`. The AEGIS project
declares its database E2E suite there, which needs PostgreSQL; a change to
its AI capability, which never touches the database, could not close on a
machine without PostgreSQL (field report P36), and ADR 0038's `"needs"`
turned the silent skip into the failure it should be. ADR 0014 had scoped
the close's coverage gate to the touched capabilities; verify had no such
scope, because a check said nothing about what it proves.

## Decision

A verify check may declare `"capabilities"`: the capabilities whose
behaviour it proves, named as their spec folders. The close hands verify
its scope — the capabilities its deltas touch and the ones whose
`Depends on` names one of them — and verify skips a check whose declared
capabilities are all outside it, listing it as not this change's. A check
that declares none runs for every change; a change with no delta has no
scope and runs every check; a plain `doctrina verify` runs every check, and
`--only` runs the close's cut by hand. A declared name with no spec is
refused at config time. A scoped run is never remembered as a green run
for `--reuse`.

## Alternatives considered

1. Infer a check's capabilities from its `paths` and each spec's `Source`
   — two guesses joined; a wrong one skips a suite silently. The project
   says it once, in the file that declares the check.
2. Let the close skip a check whose `"needs"` are unset — would let any
   change through without the suite that proves it, which is what ADR 0038
   closed.

## Consequences

**Positive**

- A change closes with the checks that prove it; the others are named, not
  hidden.

**Negative**

- A check declared with too narrow a scope is skipped for a change that can
  break it. Dependents are included to narrow the gap; CI still runs every
  check.

**Neutral**

- Undeclared checks behave as before.
