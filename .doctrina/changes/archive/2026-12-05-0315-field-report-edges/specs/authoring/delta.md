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
append-requirement event: When `doctrina change fill <id>` runs with --what, --scope or --task, the system shall write them into the proposal's What and Scope boundaries and the tasks list, replacing an unwritten placeholder or empty box first.
append-requirement unwanted: If an open or archived change shares only a two-term title with a new request, then `doctrina work` shall not hold the request as a duplicate; an archived change holds only when the prompt itself mostly repeats it.
append-criterion [verified] change fill writes What, Scope and four tasks, an unsure lane records only its signals, and a skill scaffold links no missing page — verified by `packages/doctrina-cli/test/bordas-do-relatorio-aegis.test.js`
replace-requirement unwanted 24: If an open or archived change shares only a two-term title with a new request, then `doctrina work` shall not hold the request as a duplicate.
bump-version minor
```
