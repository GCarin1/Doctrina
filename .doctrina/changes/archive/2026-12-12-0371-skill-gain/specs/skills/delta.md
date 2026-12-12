# Spec Delta — capability: skills

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/skills/spec.md`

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
append-requirement event: When `doctrina eval --skill <name>` runs with an agent command, the system shall run the skill's outcome cases from .doctrina/evals/skills/<name>.json with the skill installed where the agent reads skills and without it, compare the pass rate and the tokens the agent reports, and keep the verdict — gain for a higher pass rate, or the same with 10% fewer tokens — beside the cases; `doctrina skill list` shall mark each skill gain, no gain or not measured, and `doctrina doctor` shall name the skills measured with no gain.
append-criterion [verified] The verdict counts a higher pass rate, or 10% fewer tokens at the same rate, as a gain and reads tokens from JSON usage lines; a skill without cases is refused; a fake agent that needs the skill gives a gain with its tokens and one that ignores it no gain; skill list marks both and doctor names the one with no gain — verified by `packages/doctrina-cli/test/a-skill-prova-o-ganho.test.js`
append-header Source: `packages/doctrina-cli/src/lib/skill-gain.js`
bump-version minor
```
