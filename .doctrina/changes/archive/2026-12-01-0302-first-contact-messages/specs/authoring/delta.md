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
append-requirement event: When `intake --from-code` finds no conventional root, the system shall name the top-level folders holding code in its summary line instead of counting zero candidate areas.
append-requirement unwanted: If `intake --converted` runs while `.doctrina/product.md` still leaves Vision, Problem and Target users unwritten, then the system shall not convert the intake, unless `--force` is given.
append-requirement unwanted: If `spec set --criterion <n>:verified` names a criterion that cites no proof, then the system shall not set the mark; `<n>:verified:<path,...>` shall set it and append "— verified by" with those paths.
append-requirement event: When `change tick` ticks a box of the proposal's Verification section, the system shall say that each is a claim that something was proven and that the close runs the checks again.
append-criterion [verified] The intake names src/, a template product.md refuses the conversion, an uncited [verified] is refused and a given path is cited, and change tick names the Verification claims it ticked — verified by `packages/doctrina-cli/test/mensagens-de-primeira-viagem.test.js`
bump-version minor
```
