# Spec Delta — capability: authoring

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/authoring/spec.md`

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
append-requirement event: When a task card declares `After: <n>, …`, the system shall hold the task until those tasks are ticked: `change card` shall hand out the first released open task and refuse a numbered one that waits, naming what it waits for; `change tick` shall not tick it before them (a task ticked earlier in the same run counts); and `next` shall name the released tasks and the waiting ones.
append-requirement unwanted: If an open change's After lines name no task, make a task wait for itself, or form a cycle, then `doctrina validate` shall not pass, and shall report each as an error.
append-criterion [verified] After lines parse to task numbers and a just-proven task counts; card hands out the released task and refuses a waiting one with exit 3, tick refuses an early task and ticks in dependency order, next names released and waiting tasks; validate refuses a cycle, a self-wait and a missing task, and card then names that none is released — verified by `packages/doctrina-cli/test/o-cartao-espera-o-anterior.test.js`
bump-version minor
```
