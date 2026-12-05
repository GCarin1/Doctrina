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
append-requirement event: When `doctrina review --change` reads a changed file that three or more specs' Source claim, the system shall report it once as shared wiring and count it against no capability.
append-requirement ubiquitous: The contract check shall accept a variable declared in any committed `.env.example` of the repository, and a contract header `Runtime surface: n/a — <why>` shall replace the unchecked-surface warning.
append-requirement unwanted: If a sentence says "could not", then `doctrina clarify` shall not flag "could" as a weasel word.
append-criterion [verified] A shared file is reported once and counted against no capability, a variable in deploy/.env.example counts, a contract declaring no runtime surface is not called unchecked, and could not is not flagged — verified by `packages/doctrina-cli/test/bordas-do-relatorio-aegis.test.js`
replace-requirement unwanted 38: If a sentence says `could not`, then `doctrina clarify` shall not flag `could` as a weasel word.
bump-version minor
```
