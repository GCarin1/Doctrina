# Design — Change 0199-medicao-eval-orcamento-e-sessao

<!--
Optional, but recommended for any change with non-trivial design choices.
If this change is mechanical (a renamed field, a typo fix), delete this
file rather than leaving it empty.
-->

## Approach

One file shape for two kinds of suite. A `triage` suite is answered by the
CLI's own classifier, so it is deterministic and can gate CI; an `agent`
suite pipes each request to a command the project names and grades stdout
with regular expressions held by the evaluator. One function builds the
prompt, and the test that guards blindness reads it.

## Alternatives considered

- A model-graded rubric: rejected, it needs a model and a network inside
  a zero-dependency CLI, and its verdict drifts with the grader.
- Budgets as advice in `doctor`: rejected, advice drifts upward one
  sentence at a time; only an exit code holds a ceiling.

## Trade-offs and risks

Pattern rubrics grade the presence of a decision, not its quality. The
session reader is format-tolerant by walking every record, so a transcript
shape it has never seen yields fewer counts rather than an error.

## Decisions to record as ADRs

- Behaviour is proven by eval suites with a floor, and the rubric never
  reaches the agent.
