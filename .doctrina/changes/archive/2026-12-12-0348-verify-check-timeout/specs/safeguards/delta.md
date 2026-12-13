# Spec Delta — capability: safeguards

**Operation:** ADDED
**Target spec on apply:** `.doctrina/specs/safeguards/spec.md`

---

# Spec — Safeguards

**Capability:** safeguards
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Depends on:** gates, scaffolding
**Source:** `packages/doctrina-cli/src/commands/verify.js`, `packages/doctrina-cli/src/commands/guard.js`, `packages/doctrina-cli/src/lib/secret-guard.js`
**Last updated:** 2026-12-12
**Version:** 0.1.0

## Purpose

Define what keeps an agent's session from hanging or leaking: the bound on
a build check that never returns, and — added by later changes — the scan
for secrets and personal data in what a commit would carry, and the hook
that refuses an agent's tool call on a protected zone.

Reimplemented on 0.28 from the study branch `estudo/comparativo-orquestracao`
(its changes 0202 and 0203), which was cut from a stale `develop`. A stress
run of that branch showed each protection opt-in and therefore unused, so
here each one is written by the scaffold that a project already runs:
`verify --init` and the claude and cursor adapters.

## Requirements (EARS)

### Ubiquitous

- The system shall write the bound of every check `verify --init` seeds, so that a project gets a bounded gate without having to know the option exists.

### Event-driven

- When a verify check declares "timeout" in seconds and is still running past it, the system shall kill the check's whole process tree, report the check as HANG with the fix (close what the test leaves open, or raise the timeout) and run the next check, failing the gate; `verify --init` shall write "timeout": 300 on every check it seeds.

### State-driven

### Unwanted-behavior (must-not)

- If a check declares a timeout that is not a number of seconds above 0, then the system shall not run any check, and shall exit with the usage class naming the check.

### Optional

## Acceptance criteria

1. [verified] A check whose child and grandchild never exit is killed after its timeout and reported HANG while the next check runs; a timeout of "5m" is refused with the usage class; `verify --init` writes timeout 300 on each seeded check — verified by `packages/doctrina-cli/test/um-check-que-trava-e-morto.test.js`.

## Out of scope for this spec

- The gates that judge a change's evidence and the drivers that sequence them — the `gates` spec.
