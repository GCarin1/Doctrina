# Design — Change 0200-execucao-governada-modo-escopo


## Approach

The scope is data in the proposal, and its fingerprint is what a human
approves; any edit after approval changes the fingerprint and the close
refuses. Task gates run inside `change tick`, the moment the agent claims
the step is done, and their failures accumulate in a CLI-owned state file
so the count cannot be edited away by the agent.

## Alternatives considered

- An approval flag (`--approved`): rejected, an agent passes a flag as
  easily as a human.
- Counting failures in tasks.md: rejected, the agent writes tasks.md.

## Trade-offs and risks

`--confirm <id>` is still typeable by an agent; the guard hook closes
that path. The out-of-scope check reads the git working tree, so another
session's uncommitted files in the same tree count against the scope.

## Decisions to record as ADRs

- Scope is approved by fingerprint and state is written only by the CLI.
