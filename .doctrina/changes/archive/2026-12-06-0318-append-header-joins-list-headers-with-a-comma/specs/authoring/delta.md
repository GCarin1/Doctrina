# Spec Delta — capability: authoring

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/authoring/spec.md`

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
append-criterion [verified] append-header joins Source with a comma so its globs parse, skips an item already listed, replaces a Depends on of n/a, and joins a prose header with a semicolon — verified by `packages/doctrina-cli/test/ops-que-dizem-o-que-trocam.test.js`
replace-requirement ubiquitous 21: The ops grammar shall provide `append-header <Name>: <text>`, which adds to a header's value — after ", " for a list header (Source, Depends on, Realizes), skipping an item already listed and replacing n/a, and after "; " for any other — and `cite-criterion <n>: <path>`, which marks criterion n [verified] and appends its proof; `set-header` in a delta shall add a header the spec does not have.
replace-criterion 71: [verified] change fill writes What, Scope and four tasks, and with fewer tasks than the scaffold's boxes leaves no empty box; an unsure lane records only its signals, and a skill scaffold links no missing page — verified by `packages/doctrina-cli/test/bordas-do-relatorio-aegis.test.js`
bump-version patch
```
