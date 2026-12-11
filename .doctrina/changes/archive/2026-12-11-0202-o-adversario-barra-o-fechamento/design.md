# Design — Change 0202-o-adversario-barra-o-fechamento

## Approach

The adversary is a fixed list of deterministic checks over the proposal,
the deltas and the tasks, each finding keyed by a fingerprint of its
category, location and message. The fingerprint lets a waiver survive a
re-run and lets a fixed finding drop out on its own. The block rides the
existing governance gate, so the close, `change check` and `change
archive` refuse the same thing without a new gate.

## Alternatives considered

- A model-driven reviewer: rejected for the gate, its answer changes from
  run to run; it stays the agent's job outside the gate.
- Blocking on minor findings: rejected, a vague word in a requirement is
  worth fixing and not worth stopping a release for.

## Trade-offs and risks

The categories catch structural holes only. A criterion that cites an
existing test which proves nothing passes. On POSIX the timeout kills the
child's process group, so a check that detaches its own group survives it.

## Decisions to record as ADRs

- Material adversary findings block the close; only a human waives one.
