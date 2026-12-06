# ADR 0039 — The close undoes its own apply when a later gate stops it

- **Status:** accepted
- **Date:** 2026-12-06
- **Deciders:** maintainer, from the AEGIS field report (round 0035)
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/apply-undo.js`, `packages/doctrina-cli/src/commands/close.js`, `packages/doctrina-cli/test/o-close-desfaz-o-proprio-apply.test.js`, `packages/doctrina-cli/test/fluxo-do-delta-diz-o-proximo-passo.test.js`
- **Landed:** —

## Context

ADR 0037 made the close ask, before the apply, every gate it can answer
without the applied tree: coverage on the specs as the deltas will leave
them, and the docs and changelog gates. The field report that followed it
(round 0035, P1) found the old state again: the project's verify ran its E2E
suite after the apply, the suite failed, and the specs were already
rewritten. Verify cannot move before the apply — it runs the project's own
checks, which may read the specs, and it must check the tree the change
leaves. A stop there left a change applied, and the person had to decide by
hand whether to keep it or undo it.

## Decision

Before the apply step, the close takes a copy of every file the apply may
write: each delta's target spec (an absent one recorded as absent, with the
folder the apply would create), the proposal, the tasks and the index. When
a step from the apply up to the archive stops the close — the apply itself
included, since one delta can be written before another fails — the close
puts the copy back, byte for byte, and says which files it restored. The
next `doctrina close <id>` starts from the same tree. A close that resumes a
change already applied (by `change apply` by hand, or a close that was
killed) has taken no copy and resumes as before. A stop after the archive
undoes nothing: the change has moved and the tree is the closed one.

## Alternatives considered

1. Run verify before the apply — it would check a tree the change does not
   leave, and a project whose checks read the specs would pass on the old
   ones.
2. Keep the applied state and say it resumes (change 0295) — what the field
   report rejected: the person cannot tell, mid-repair, what the close wrote.
3. Snapshot all of `.doctrina/` — copies files the apply never writes and
   would undo a person's edit made while verify ran.

## Consequences

**Positive**

- A stopped close leaves the project as it found it; the stop message names
  what was put back.

**Negative**

- A gate that the project runs inside verify and that writes files outside
  `.doctrina/` is not undone; the close only restores what its apply wrote.

**Neutral**

- The applied-but-not-archived state still exists — `change apply` by hand
  makes it — and the late-delta rules of change 0247 still apply to it.
