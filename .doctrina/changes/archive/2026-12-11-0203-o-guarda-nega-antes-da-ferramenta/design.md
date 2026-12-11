# Design — Change 0203-o-guarda-nega-antes-da-ferramenta

## Approach

One decision function, `hookDecision`, takes a normalised tool call and
answers allow or deny with a reason. `guard check` and `guard hook`
both call it, so a path a person checks by hand gets the answer the agent
gets. The scope rules are the ones the close already enforces
(`mayWrite`, the change's Mode and Scope); the hook moves the same check
to before the write.

## Alternatives considered

- Enforcing scope only at the close: rejected, the file is written and
  read by then, and a secret read is already in the session.
- One settings file per agent shipped as a template: rejected, a project's
  own hooks would be overwritten; the install merges instead.

## Trade-offs and risks

Pattern matching misses a secret in an unknown format and flags a test
fixture that looks like one. The zone check on a shell command is a
substring match on the zone's literal prefix: a command that builds the
path at run time passes it.

## Decisions to record as ADRs

- The guard answers before the tool runs, fails closed on input it cannot
  read, and keeps the human acts human.
