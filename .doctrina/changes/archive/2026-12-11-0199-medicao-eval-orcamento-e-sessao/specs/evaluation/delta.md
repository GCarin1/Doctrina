# Spec Delta — capability: evaluation

**Operation:** ADDED
**Target spec on apply:** `.doctrina/specs/evaluation/spec.md`

<!--
For ADDED: include the full new spec body below. On apply, the body is
written verbatim to the target path.

For MODIFIED: prefer a fenced `ops` block — on apply the CLI executes it
against the target spec, all ops or none (ADR 0007). The verbs cover
headers, acceptance criteria, AND the EARS requirement bullets, so a
typical delta applies mechanically end to end; only free-prose rewrites
(Purpose, Maturity, ...) stay a by-hand merge. A MODIFIED delta with no
`ops` block prints a manual-merge pointer.

  ```ops
  set-header Implementation: verified — durable adapter (`src/db.ts`)
  bump-version minor
  set-criterion 1: verified
  append-criterion [unverified] new signal — verified by `test/x.test.ts`
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
  ```

Requirement sections: ubiquitous | event | state | unwanted | optional.
append-* ops resolve numbering/position at APPLY time, so several open
changes appending to the same spec never collide on numbers — order of
application decides.

For REMOVED: the body may be empty; on apply, the target spec file is
deleted and the capability is recorded in the change archive only.
-->

---

<!-- delta body below -->

# Spec — Behavioural Evaluation and Measurement

**Capability:** evaluation
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Source:** `packages/doctrina-cli/src/commands/eval.js`, `packages/doctrina-cli/src/lib/{eval-model,meter,session-audit}.js`
**Last updated:** 2026-12-11
**Version:** 0.1.0

## Purpose

Define how a project proves that the rules an agent follows still produce
the right behaviour, and how it measures what that behaviour costs. The
CLI's unit tests prove the CLI works; they cannot see an agent reading
AGENTS.md and the playbooks and making the wrong call. Three meters close
that gap: `eval` scores labelled cases against a floor, `context --meter`
holds what every session reads under declared ceilings, and `metrics
--session` reads what one agent session actually did.

## Requirements (EARS)

### Ubiquitous

- The system shall read eval suites from `.doctrina/evals/<name>.json`, each declaring a kind (`triage` or `agent`), an optional floor `min` between 0 and 1, and a non-empty list of cases with unique ids.
- The system shall score a `triage` suite with the CLI's own lane classifier, so the suite needs no model and no network and yields the same score on every machine.
- The system shall build an agent's prompt from a case's request and context only, and shall keep the case's rubric out of every prompt.
- The system shall report each suite's score overall and broken down by case type.
- The system shall estimate tokens for a budget scenario with each line ending counted as one character.
- The system shall record from a session transcript only metadata — tool names, the paths their inputs name, and token counts — and never the text of a prompt, an answer or a command's arguments.

### Event-driven

- When `doctrina eval` runs, the system shall exit 1 when any suite scores under its floor or cannot be scored, and 0 when every suite meets its floor.
- When `doctrina eval` runs with no suite named, the system shall run every suite and skip, naming it, an `agent` suite that has no agent command.
- When `doctrina eval <suite>` names an `agent` suite and no agent command is given by `--agent` or by the suite, the system shall exit with the precondition class.
- When an `agent` suite runs, the system shall pipe each case's prompt to the agent command on stdin and fail the case whose stdout misses a `must` pattern or matches a `must_not` pattern.
- When `doctrina context --meter` runs and `.doctrina/budgets.json` declares scenarios, the system shall measure each scenario's files or command output and exit 1 when a scenario is over its ceiling or cannot be measured.
- When `doctrina context --meter` runs and no budgets are declared, the system shall measure the session primer and AGENTS.md and exit 0.
- When `doctrina metrics --session <file>` runs, the system shall report the tool calls by name, the files read more than once, the files written, and the token totals of that transcript.

### Unwanted-behavior (must-not)

- If a suite names an unknown kind, an out-of-range floor, a duplicate case id, a case with no prompt, a triage case with no valid lane, or an invalid rubric pattern, the system shall not score it and shall name every problem.
- If a budget scenario names a file that does not exist or a command that produces no output, the system shall not report it as under budget.
- If `--min`, `--agent` or `--session` is given without a value, the system shall not fall back to a default, and shall exit with the usage class.

## Acceptance criteria

The evaluation capability is spec-compliant when:

1. [verified] A triage suite is scored by the classifier, broken down by case type, passes at its floor and fails under a higher `--min` — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`.
2. [verified] An unknown suite, a bad floor and a malformed suite are refused with their exit classes — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`.
3. [verified] `suiteErrors` names every structural problem of a suite — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`.
4. [verified] The prompt an agent receives carries the request and context and none of the rubric — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`.
5. [verified] An agent suite is skipped by a bare run without a command, refused when named without one, and graded blind when run — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`.
6. [verified] The meter fails a scenario over its ceiling and one that cannot be measured, passes one under it, and never gates with nothing declared — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`.
7. [verified] The token estimate of a CRLF text equals that of its LF original — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`.
8. [verified] A session audit counts tools, re-reads, writes and tokens, and `metrics --session` prints none of the session's text — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`.

## Out of scope for this spec

- Judging the quality of an agent's prose beyond pattern rubrics.
- Hosting or calling a model: an agent suite runs whatever command the project names.
- The context pack's own budget (covered by the `insight` spec).
