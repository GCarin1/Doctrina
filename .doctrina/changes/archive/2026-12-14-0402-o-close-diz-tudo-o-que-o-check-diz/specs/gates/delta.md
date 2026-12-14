# Spec Delta — capability: gates

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/gates/spec.md`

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
append-requirement event: When `doctrina close` stops before its apply at unchecked boxes, the system shall also name, under them, every refusal `change check` names after the boxes — coverage, Affects specs, docs and changelog — and write nothing.
append-requirement ubiquitous: The system shall say, where coverage would stop a close at a criterion the change writes, that only `Implementation: planned — <why>` defers its proof, and `partial` and `implemented` ask for it.
append-requirement ubiquitous: The system shall end the structure section of `change check` with a verdict that names itself the structure's and says the close's verdict follows.
append-criterion [verified] a close stopped at an unchecked task also names the coverage refusal, the coverage message says only planned defers a proof, and the check's structure line says it is the structure's — verified by `packages/doctrina-cli/test/o-close-diz-tudo-o-que-o-check-diz.test.js`
bump-version minor
```
