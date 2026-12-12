# Spec Delta — capability: runtime-surface

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/runtime-surface/spec.md`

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
append-requirement event: When `doctrina contract pin <name> <file>...` runs, the system shall record each file's sha256 and the date under the contract's `## Pins`, replacing a pin of the same path, refusing a path that is not a file with nothing written; the contract's structural checks shall report a pinned file that changed as CT04 and one that is gone as CT05, both errors.
append-criterion [verified] a sibling repository's file pinned by a relative path passes contract check, fails it as CT04 once it changes, passes again once pinned again, and fails as CT05 once deleted; a missing file pins nothing — verified by `packages/doctrina-cli/test/o-contrato-fixa-o-arquivo-de-outro-time.test.js`
append-header Source: `packages/doctrina-cli/src/lib/pins.js`
bump-version minor
```
