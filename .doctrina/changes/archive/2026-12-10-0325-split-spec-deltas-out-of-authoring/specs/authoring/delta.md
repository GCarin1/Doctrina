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
remove-requirement ubiquitous 23: moved to the spec-deltas spec
remove-requirement ubiquitous 22: moved to the spec-deltas spec
remove-requirement ubiquitous 21: moved to the spec-deltas spec
remove-requirement ubiquitous 20: moved to the spec-deltas spec
remove-requirement ubiquitous 19: moved to the spec-deltas spec
remove-requirement ubiquitous 11: moved to the spec-deltas spec
remove-requirement ubiquitous 1: moved to the spec-deltas spec
remove-requirement event 77: moved to the spec-deltas spec
remove-requirement event 72: moved to the spec-deltas spec
remove-requirement event 70: moved to the spec-deltas spec
remove-requirement event 69: moved to the spec-deltas spec
remove-requirement event 68: moved to the spec-deltas spec
remove-requirement event 57: moved to the spec-deltas spec
remove-requirement event 51: moved to the spec-deltas spec
remove-requirement event 35: moved to the spec-deltas spec
remove-requirement event 30: moved to the spec-deltas spec
remove-requirement event 10: moved to the spec-deltas spec
remove-requirement unwanted 3: moved to the spec-deltas spec
remove-requirement unwanted 2: moved to the spec-deltas spec
remove-criterion 76: moved to the spec-deltas spec
remove-criterion 73: moved to the spec-deltas spec
remove-criterion 72: moved to the spec-deltas spec
remove-criterion 70: moved to the spec-deltas spec
remove-criterion 68: moved to the spec-deltas spec
remove-criterion 65: moved to the spec-deltas spec
remove-criterion 64: moved to the spec-deltas spec
remove-criterion 60: moved to the spec-deltas spec
remove-criterion 59: moved to the spec-deltas spec
remove-criterion 57: moved to the spec-deltas spec
remove-criterion 51: moved to the spec-deltas spec
remove-criterion 46: moved to the spec-deltas spec
remove-criterion 45: moved to the spec-deltas spec
remove-criterion 38: moved to the spec-deltas spec
remove-criterion 37: moved to the spec-deltas spec
remove-criterion 25: moved to the spec-deltas spec
set-header Source: `packages/doctrina-cli/src/commands/{intake,work,spec,change,decision,contract,skill,intent}.js`, `packages/doctrina-cli/src/lib/{change-numbers,work-model,intake-model,code-inventory,lexicon,adr-guard,criteria,names}.js`
append-section Purpose: The delta's ops grammar and the commands that write, preview and apply it (`change delta`, `change check`, `change apply`) moved to the `spec-deltas` spec when this one crossed its 400-line cap again (change 0325).
append-section Out of scope: - The delta ops grammar and `change delta`, `change check` and `change apply` — covered by the `spec-deltas` capability spec.
bump-version minor
```
