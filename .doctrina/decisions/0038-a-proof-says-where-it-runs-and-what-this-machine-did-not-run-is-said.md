# ADR 0038 — A proof says where it runs, and what this machine did not run is said

- **Status:** accepted
- **Date:** 2026-12-05
- **Deciders:** maintainer, from the AEGIS field report
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/coverage-model.js`, `packages/doctrina-cli/src/commands/verify.js`, `packages/doctrina-cli/test/prova-que-roda-em-outro-lugar.test.js`
- **Landed:** —

## Context

The AEGIS project builds for Windows and Linux and needs PostgreSQL for part
of its suite. Its field report found the proof model blind to where a proof
runs: coverage accepted as `[verified]` a test that only runs on Windows,
on a Linux machine, by checking that the file existed — and that test
crashed for two releases before CI caught it (P15, P18). A suite that skips
itself without its database exits 0 and passed as proof (P28). `verify` ran
what the host supported and never said what it left out (P19). A sample in
an ignored folder passed locally and broke CI, where no commit carried it
(P26). Two-machine criteria read as fully proven from two partial citations
(P35).

## Decision

A criterion's citation says where its proof runs: "(on windows|linux|macos)"
and "(needs ENV_VAR[, ENV_VAR])" after the path. Coverage keeps such a
criterion covered — the CI that runs it is the proof — and says, on a
machine that cannot run it, that it was not run here, with a count in the
summary. A verify check declares "on" (it runs only there; elsewhere it is
listed as not run here) and "needs" (a run without that environment fails,
because a self-skipping suite proves nothing). A covered criterion whose
cited file git ignores is refused under `--strict`: no commit carries it.

## Alternatives considered

1. Wait for the CI result before a close — couples the close to a remote
   service and a network the CLI does not otherwise need.
2. Refuse any proof this machine cannot run — would make a Windows-only
   capability unclosable from Linux, which is where its CI is configured.

## Consequences

**Positive**

- What this run did not execute is printed, every time; a missing service
  fails instead of skipping.

**Negative**

- The annotation is the author's word: a test that runs on Windows but is
  not annotated still reads as run here. The skill
  `a-proof-names-where-it-runs` says to annotate.

**Neutral**

- A release test that joins two partial proofs (P35) is still the
  project's to write; the annotations make the parts visible.
