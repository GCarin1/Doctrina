# ADR 0043 — change tick runs the Verify command a task card declares

- **Status:** accepted
- **Date:** 2026-12-12
- **Deciders:** maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/task-receipts.js`, `packages/doctrina-cli/test/o-pronto-tem-recibo.test.js`
- **Landed:** —

<!--
Evidence anchors the decision to reality. Once accepted, cite the file(s)
that prove this decision is actually implemented, in backticks, e.g.
"- **Evidence:** `proto/order.proto`, `services/gateway/grpc.ts`".
`doctrina validate` warns when cited evidence is missing on disk (the
decision drifted from the code) or when an accepted ADR cites none. For a
process decision with no code artifact, write "n/a — <why>".

Landed is the non-mutating "this decision is now implemented and verified
here" stamp. Many ADRs are accepted at design time with "Evidence: n/a — no
implementation yet"; once the capability ships, run
"doctrina decision land NNNN `path/to/proof.ts` ..." to record the date and
proof without editing the immutable body. A filled Landed satisfies the
accepted-ADR evidence check.
-->

## Context

A task card already carries the command that proves it: its `Verify:` line,
written by the planner for the executor. `doctrina change tick` only ticked
the box. A card whose Verify always failed was ticked with exit 0, and the
close then ran the project's whole `verify`, which a task-specific check is
not part of — so "done" meant "somebody said so". Asking an agent for
honesty was not enough: the data that proves a task was already on the card and
nothing used it.

Running it means the CLI executes a command written in `tasks.md`, an
artifact of a change folder. SECURITY.md listed exactly the processes the
CLI may start, and `tasks.md` was not among them.

## Decision

`doctrina change tick` runs the `Verify:` command of each task card it is
asked to tick, in the project root, through the shell, with the command
printed before it runs and a bound (300 seconds, or the card's `Timeout:`)
past which its process tree is killed and reported as HANG. The box is
ticked only when the command exits 0; `--all` stops at the first failure.
Each run writes a receipt in the change folder (`receipts.json`): the task,
the command, the exit, the duration and the fingerprint of the code it ran
on (the working tree minus `.doctrina/`), with a hash of the receipt kept
as a seal in the git directory.

`Verify: manual — <what was seen>` is recorded as a declaration, never as a
run. A card with no Verify line ticks as before and is counted as a claim.

`doctrina close` reads the receipts before it applies anything, and runs
again (each distinct command once) every ticked task whose receipt is
missing, failed, names another command, was taken on other code, or does
not match its seal. A failure stops the close with nothing written;
`--force` closes anyway.

`tasks.md` joins `verify.json` as executable configuration: the same trust
boundary, stated in SECURITY.md.

## Alternatives considered

1. A new field the planner fills to opt in. Rejected: a field nobody fills
   protects nobody (plan rule 2); the Verify line is already written.
2. Trusting a receipt the tick wrote, with no re-run at the close.
   Rejected: a receipt taken on code that changed since proves the old
   code, and a receipt edited in the tree proves nothing.
3. Signing receipts. Rejected for now: the CLI holds no secret an agent in
   the same sandbox could not read. The seal outside the tree catches an
   accident; deliberate evasion needs an operating-system boundary.

## Consequences

**Positive**

- No task is ticked over a failing Verify; a failure surfaces at the task
  that caused it, not at the close.
- A task ticked by hand in `tasks.md` is run by the close, which closes the
  gap a dogfood run found (boxes ticked by editing the file).

**Negative**

- The CLI runs commands from `tasks.md`; opening a change from a repository
  you do not trust and ticking it runs what that repository chose.
- A close re-runs task checks the code moved past, on top of `verify`.

**Neutral**

- A fresh clone has no seals, so its first close re-runs every Verify.

<!--
Once this ADR is accepted, do not edit it. To change the decision,
create a new ADR that supersedes this one and update the "Superseded by"
header above to point at the new ADR. Status transitions:
proposed -> accepted | rejected
accepted -> deprecated | superseded by NNNN
-->
