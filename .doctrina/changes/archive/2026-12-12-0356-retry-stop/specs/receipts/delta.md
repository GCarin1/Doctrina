# Spec Delta — capability: receipts

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/receipts/spec.md`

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
append-requirement event: When a task's Verify fails, the system shall count its failures in a row of the same command in the receipt, with the last attempts' exit and output tail; at the second it shall print both attempts and say to change the approach, and at the third it shall stop the change: `change tick` shall not run that Verify, and `change check` and `doctrina close` shall refuse naming `doctrina change unblock <id> --reason`. A pass, another command, or a recorded decision starts the count again.
append-requirement event: When `doctrina change unblock <id> [n] --reason "<decision>"` runs in an interactive terminal on a stopped task, the system shall record the decision in receipts.json and start the count again; off a terminal it shall record nothing and exit with the precondition class, naming the person's command.
append-criterion [verified] Two failures print both attempts and the advice; the third stops the tick with no contradicting hint, a fourth tick runs nothing, check names the stop and the close refuses even a task ticked by hand; unblock with no terminal exits 3 recording nothing and without a reason exits 2; another command, a decision and a pass each start the count again; in a terminal (linux, through script) the decision is recorded and the next tick runs — verified by `packages/doctrina-cli/test/a-terceira-falha-para-a-change.test.js`
bump-version minor
```
