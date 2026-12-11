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
append-criterion [verified] spec set applies two --criterion, derives auto after them, quotes a bare path once, refuses a bare "verified by" as no proof, and names a partial header a verified criterion left behind — verified by `packages/doctrina-cli/test/o-spec-set-aplica-cada-criterio.test.js`
replace-requirement unwanted 21: If `spec set --criterion <n>:verified` names a criterion that cites no path in backticks — a bare "verified by <path>" included — then the system shall not set the mark; `<n>:verified:<path,...>` shall set it, quoting a path the criterion already names where it stands and appending "— verified by" with the others.
replace-requirement event 8: When `doctrina spec set <capability>` runs with at least one of `--implementation`, `--status`, `--bump major|minor|patch`, or `--criterion "<n>:<mark>"`, the system shall apply those bounded ops to the spec headers (and criterion marks) — every `--criterion` given, in order, before `--implementation auto` derives the header from the criteria as the call leaves them — stamp `Last updated`, and regenerate `.doctrina/index.json` from the tree so the spec and index never drift, all ops or none, leaving the spec untouched on any error (ADR 0007/0009); with no edit flag it exits 2. When a criterion moves without `--implementation`, the system shall name an Implementation header coverage no longer supports and `--implementation auto`.
bump-version minor
```
