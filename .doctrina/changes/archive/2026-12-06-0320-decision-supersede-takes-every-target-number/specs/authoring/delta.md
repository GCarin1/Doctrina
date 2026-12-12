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
  replace-criterion 3: [unverified] the signal, reworded in place
  append-section Out of scope: - refunds to a card
  replace-section Purpose: Takes payments and refunds them.
  ```

Requirement sections: ubiquitous | event | state | unwanted | optional.
To take one out: `remove-requirement <section> <n>` / `remove-criterion <n>`
(the criteria after it renumber; write removals highest number first).
append-* ops resolve numbering/position at APPLY time, so more than one open
changes appending to the same spec never collide on numbers — order of
application decides.

For REMOVED: the body may be empty; on apply, the target spec file is
deleted and the capability is recorded in the change archive only.
-->

---

<!-- delta body below -->

```ops
append-criterion [verified] One ADR supersedes two given as `0001,0002`, carrying `Supersedes: 0001, 0002` with each target superseded by it; a target still proposed refuses the whole supersede with nothing written; a second number that is no ADR is refused naming the grammar — verified by `packages/doctrina-cli/test/only-an-accepted-adr-is-superseded.test.js`
replace-requirement event 14: When `doctrina decision supersede <number>...` runs, the system shall create one new ADR that supersedes every target number given before the title, checking each target before writing anything, and update only the `Status:` and `Superseded by:` headers of each target ADR.
replace-requirement event 53: When `doctrina decision supersede` creates a successor ADR, the system shall carry the superseded ADRs' Scope into it — their union, or none when any of them is global — and say so, because an unscoped ADR is global and the refinement of a decision that governed one capability would otherwise load into every context pack.
replace-requirement unwanted 12: The system shall not create an ADR whose title is only digits; `decision supersede` reads every leading number as a target, refuses a target that does not exist with nothing written, and names the grammar `supersede <number>[ <number>...] "<title>"`.
bump-version minor
```
