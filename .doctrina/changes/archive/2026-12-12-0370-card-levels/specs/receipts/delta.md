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
append-requirement event: When a task card declares `Level: light | standard | strong`, the system shall show on the card the model .doctrina/config.json "levels" names for it, record the level in the task's receipt, and at the second failure in a row of its Verify recommend one level up, once; `doctrina metrics --levels` shall report the first-try rate per level from the receipts and suggest moving a level only for a group of 20 tasks or more, naming how many.
append-criterion [verified] A card shows its level's model and levels is a known config key; the second failure recommends one level up and neither the first nor the third does; the receipt keeps the level and metrics --levels gives the rate with no suggestion under 20 tasks; over 20 tasks, easy work suggests a level down and hard work a level up — verified by `packages/doctrina-cli/test/o-cartao-recomenda-o-modelo.test.js`
append-header Source: `packages/doctrina-cli/src/lib/card-levels.js`
bump-version minor
```
