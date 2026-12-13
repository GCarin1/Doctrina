# Spec Delta — capability: triage

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/triage/spec.md`

<!--
For ADDED: include the full new spec body below. On apply, the body is
written verbatim to the target path.

For MODIFIED: prefer a fenced `ops` block — on apply the CLI executes it
against the target spec, all ops or none (ADR 0007). The verbs cover
headers, acceptance criteria, AND the EARS requirement bullets, so a
typical delta applies mechanically end to end, and the prose sections
(Purpose, Out of scope, Maturity) take append-section / replace-section.
A MODIFIED delta with no `ops` block prints a manual-merge pointer.

  ```ops
  set-header Implementation: verified — durable adapter (`src/db.ts`)
  bump-version minor
  set-criterion 1: verified
  append-criterion [verified] new signal — verified by `test/x.test.ts`
  append-criterion [unverified] a signal no test proves yet
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
  extend-requirement ubiquitous 3: `/v1/export`
  replace-criterion 3: [unverified] the signal, reworded in place
  append-section Out of scope: - refunds to a card
  replace-section Purpose: Takes payments and refunds them.
  ```

Requirement sections: ubiquitous | event | state | unwanted | optional.
To take one out: `remove-requirement <section> <n>` / `remove-criterion <n>`
(the criteria after it renumber; write removals highest number first).
append-* ops resolve numbering/position at APPLY time, so several open
changes appending to the same spec never collide on numbers — order of
application decides.

For REMOVED: the body may be empty; on apply, the target spec file is
deleted and the capability is recorded in the change archive only.
-->

---

<!-- delta body below -->

```ops
append-requirement event: When `doctrina eval` runs, the system shall score each suite in `.doctrina/evals/` against its floor — a triage suite through the CLI's own classifier with no model, an agent suite by piping each request to the named command and grading the answer against a rubric the agent never sees — report the score by case type and each failing case, refuse to score a malformed suite, and exit 1 when a suite is under its floor.
append-criterion [verified] a malformed suite is refused, an agent prompt carries no rubric, a triage suite under its floor fails naming the case and passes with --min lowered, and this repository's 64-case suite holds its floor — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`
append-header Source: `packages/doctrina-cli/src/lib/eval-model.js`, `packages/doctrina-cli/src/commands/eval.js`
bump-version minor
```
