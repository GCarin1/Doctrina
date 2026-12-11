# Design — Change 0201-licoes-e-cadeia-de-autoridade


## Approach

A lesson is a skill file with `kind: lesson`, so it is stored, indexed
and listed by the machinery that already exists; only its counters and
its place in the authority chain are new.

## Alternatives considered

- A separate `lessons/` folder: rejected, a second memory store with its
  own index and its own drift.
- Automatic promotion at three reinforcements: rejected, promotion writes
  a rule and a rule needs an author.

## Trade-offs and risks

Merge candidates come from term overlap, so two lessons phrased
differently about the same fact are missed. The domain cap is a warning,
not an error: a project in a hard stretch records a lesson a day for a week.

## Decisions to record as ADRs

- The authority chain: ADRs over specs over contracts over product intent
  over hub rules over skills and lessons over the session.
