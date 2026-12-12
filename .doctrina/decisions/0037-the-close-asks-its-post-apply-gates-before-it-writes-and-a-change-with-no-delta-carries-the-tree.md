# ADR 0037 — The close asks its post-apply gates before it writes, and a change with no delta carries the tree

- **Status:** accepted
- **Date:** 2026-12-05
- **Deciders:** maintainer, from the AEGIS field report
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/commands/close.js`, `packages/doctrina-cli/test/close-confere-antes-de-escrever.test.js`
- **Landed:** —

## Context

A field report from a nine-milestone project (AEGIS) names the close's worst
habit first: it applies the delta to the spec and only then stops at a gate,
leaving a project half-closed that needed hand repair (P1). Change 0284
moved the archive's checkbox question before the apply, but coverage and the
docs gate still ran after it. The same report found the lightest lane
answering for the most: a change with no delta was gated on the coverage of
the whole tree, including criteria of milestones not yet started (P32),
while a change with deltas answered only for the criteria it wrote (ADR
0034).

## Decision

Before it writes anything, `doctrina close` asks the gates that can stop it
after the apply and that it can answer without running the build: the
coverage of the specs as the change's deltas will leave them, computed in
memory (MODIFIED ops applied to the current text, an ADDED body taken as the
spec), and the docs and changelog gate, which read only the change. A close
those would stop refuses with nothing written. An applied change resumes
past the question; `--force` keeps its meaning. A change with no delta
writes no criterion, so its coverage step carries every unproven criterion
in the tree and fails only on a citation that does not resolve.

## Alternatives considered

1. Undo the apply when a later gate fails — a second write path to keep
   correct, and the verify step's failures are already resumable.
2. Run the whole sequence on a copy of the tree — the verify step would run
   twice, the slowest step of the close.

## Consequences

**Positive**

- The two gates that most often stopped a close after the apply now stop it
  before; the spec on disk only changes on a close that will finish or that
  fails in verify, which resumes.

**Negative**

- A REMOVED delta, or ops that do not apply, are left to the apply step:
  the preflight asks only what it could project.

**Neutral**

- ADR 0014's fallback "a delta-less change gates the whole tree" now carries
  the tree's unproven criteria instead, as ADR 0034 does inside a
  capability.
