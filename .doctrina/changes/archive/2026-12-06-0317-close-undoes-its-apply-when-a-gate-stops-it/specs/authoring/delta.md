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
replace-requirement ubiquitous 19: The system shall drop the RANKED GUESS comment when change delta writes ops into the guessed delta, say that stale prose is edited in the spec itself, and say, when a close stops past its apply step, that the apply was undone — or, for a change applied before the close began, that the delta is applied and close resumes.
replace-criterion 57: [verified] After an apply, an op added to the same delta and a delta added for another capability are applied by the next close exactly once, with one version bump; an applied op that was edited stops the apply with nothing written; an applied change with no record answers "already applied" — verified by `packages/doctrina-cli/test/o-delta-que-chega-depois-do-apply.test.js`.
replace-criterion 64: [verified] change delta removes the RANKED GUESS comment; a close that stops at verify after the apply says the apply was undone, and over a change applied by hand says the delta is applied and close resumes; the stale advice says to edit the spec line — verified by `packages/doctrina-cli/test/fluxo-do-delta-diz-o-proximo-passo.test.js`.
bump-version patch
```
