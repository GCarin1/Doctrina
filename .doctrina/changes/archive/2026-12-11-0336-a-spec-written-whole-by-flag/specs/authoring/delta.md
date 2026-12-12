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
append-requirement event: When `doctrina spec set <capability> --source "<paths>"` runs, the system shall write the Source header, each path or glob in backticks, creating it when the spec has none.
append-criterion [verified] `spec new` writes Source, Status and Implementation, keeps no bullet in an empty requirement section, names a Portuguese requirement without "deve" in Portuguese and leaves validate with no error; `spec set --source` writes a brace glob whole — verified by `packages/doctrina-cli/test/spec-new-preenche-por-flag.test.js`
replace-requirement event 70: When `doctrina spec new <capability>` is given --purpose, --requirement "<section>: <text>", --criterion, --realizes, --source, --status or --implementation, the system shall write them into the new spec through the delta ops before the file exists — the first criterion replacing the template's placeholder, a requirement section left empty keeping no bullet, the index recording what was written — and shall name each requirement the EARS check flags, in the spec's language; it shall refuse with nothing written when one cannot be written, or when the bug shape is asked.
bump-version minor
```
