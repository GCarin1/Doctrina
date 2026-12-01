# Spec Delta — capability: gates

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/gates/spec.md`

<!--
For ADDED: include the full new spec body below. On apply, the body is
written verbatim to the target path.

For MODIFIED: prefer a fenced `ops` block — on apply the CLI executes it
against the target spec, all ops or none (ADR 0007). The verbs cover
headers, acceptance criteria, AND the EARS requirement bullets, so a
typical delta applies mechanically end to end; only free-prose rewrites
(Purpose, Maturity, ...) stay a by-hand merge. A MODIFIED delta with no
`ops` block prints a manual-merge pointer.

  ```ops
  set-header Implementation: verified — durable adapter (`src/db.ts`)
  bump-version minor
  set-criterion 1: verified
  append-criterion [verified] new signal — verified by `test/x.test.ts`
  append-criterion [unverified] a signal no test proves yet
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
  replace-criterion 3: [unverified] the signal, reworded in place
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
append-criterion [verified] A change on an absorbed spec closes with the baseline's unproven criterion carried, while a criterion it writes unproven stops the close naming the spec file — verified by `packages/doctrina-cli/test/close-cobra-so-o-que-a-mudanca-escreve.test.js`
replace-requirement event 6: When `doctrina close <id>` gates coverage, the system shall scope it to the capabilities the change's deltas touch (falling back to the whole tree for a delta-less change), so a declared deferral elsewhere cannot block an unrelated close (ADR 0014), and within them to the criteria the change writes — an unproven criterion it does not write is reported as carried, never this close's failure, while a citation that does not resolve stays gated; a failing coverage step names the spec file to edit (ADR 0034).
bump-version minor
```
