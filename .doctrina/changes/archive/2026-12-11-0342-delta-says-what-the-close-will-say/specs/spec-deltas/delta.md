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
append-criterion [verified] append-header joins a clause to Implementation's note after " — ", refuses a new state naming set-header; the EARS advice names `unwanted 1` and the replace op; a [verified] criterion citing no backticked path, or a file not on disk, is named when the delta is written — verified by `packages/doctrina-cli/test/o-delta-diz-o-que-o-close-dira.test.js`
extend-requirement ubiquitous 5: and append-header on a state header (Status, Implementation) shall add the text to the header's note, after " — " when it has none, refusing a value that is itself a state and naming set-header
extend-requirement event 7: — naming the requirement by the section and number a `replace-requirement` op takes — and about each [verified] criterion it writes that cites no path in backticks or cites a file not on disk
append-requirement event: When `change delta` appends a requirement or a criterion, the system shall print the number it will have once the delta lands — `<cap>-R<n>` with its section and number, `<cap>-C<n>` — as `show` and a task card read them.
append-criterion [verified] change delta prints `new <cap>-R<n> · <section> <n>` and `new <cap>-C<n>` for each line it appends, and append-requirement into an empty section keeps a blank line before the next heading — verified by `packages/doctrina-cli/test/o-delta-diz-o-que-o-close-dira.test.js`
bump-version minor
```
