# Spec Delta — capability: safeguards

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/safeguards/spec.md`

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
append-requirement event: When an agent's hook call writes — by an edit tool, or by a shell line whose verb is not a read — to a file that configures the guard or the gates (the agents' hook settings in the project or the home, .doctrina/config.json, .doctrina/verify.json, .git/hooks, .husky), the system shall answer ask, so the person decides; reading those files shall stay allowed.
append-requirement ubiquitous: The guard hook shall read a shell word as the shell would — an escaped character, quotes inside a word, a bracket expression, a variable assigned on the same line, a nested shell or interpreter call — before deciding it, shall deny a payload it cannot read when guard.mode is strict, and shall append every deny and ask to doctrina-guard.log in the git directory with the time, agent, tool, kind and zone and never a value; `doctrina guard log` shall print it.
append-requirement ubiquitous: `doctrina eval` shall score a suite of kind guard — each case a tool call and the answer the hook owes it, deny, ask or allow — with no model, and this repository shall keep its attack suite in .doctrina/evals/guard-attacks.json at a floor of 100%.
append-criterion [verified] Writes to hook settings (project and home), verify.json and git hooks by edit tool or shell line ask while reads and ordinary writes pass; escaped, quoted, bracketed, variable and nested-shell reads of .env are denied; an unreadable payload is allowed by default and denied in strict mode; the log holds kinds and zones without the command or content and guard log reads it; a malformed guard suite is refused and the attack suite passes at 100% — verified by `packages/doctrina-cli/test/o-guarda-nao-se-deixa-desligar.test.js`
append-header Source: `packages/doctrina-cli/src/lib/eval-model.js`
bump-version minor
```
