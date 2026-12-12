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
append-requirement event: When `doctrina close` archives a change, the system shall write dossier.md and dossier.json beside the archived change, gathered from what it recorded — the requirements its deltas add, each proven criterion and its cited test, how each task was proven, the scope with each exception and its reason, the approval, each stop lifted and its reason, and the cost or not measured — and `doctrina delivery status` shall name each archived change's dossier.
append-criterion [verified] A closed change's archive holds dossier.md with its why, requirement, proven criterion and test, task and command, scope and cost not measured, and dossier.json with the proof; a change with an approval, a lifted stop, a scope exception and a manual declaration names each in its dossier — verified by `packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js`
append-header Source: `packages/doctrina-cli/src/lib/dossier.js`
bump-version minor
```
