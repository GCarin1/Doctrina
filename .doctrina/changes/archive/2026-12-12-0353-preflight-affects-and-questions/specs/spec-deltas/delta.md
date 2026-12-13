# Spec Delta — capability: spec-deltas

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/spec-deltas/spec.md`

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
append-requirement event: When `change check` or `close` reads a change not yet applied, the system shall refuse before the apply, naming the fix, a proposal whose `Affects specs:` names a capability the change has no delta for or omits one a delta changes, and shall list each open question of the proposal without refusing it, the close repeating them in its sentence for the human.
append-criterion [verified] Affects specs naming a capability with no delta stops change check and the close before the apply with the fix named and nothing applied; an open question passes, is listed by change check and repeated in the close's sentence for the human — verified by `packages/doctrina-cli/test/o-preflight-ve-o-que-o-adversario-via.test.js`
bump-version minor
```
