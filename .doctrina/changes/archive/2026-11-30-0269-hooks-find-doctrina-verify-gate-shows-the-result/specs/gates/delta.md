# Spec Delta — capability: gates

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/gates/spec.md`

<!-- RANKED GUESS — no --capability was given. `doctrina work` picked
     `gates` by deterministic term overlap (score 329, beating `console` (319)).
     It is a hint, never a decision (ADR 0005). If it is the wrong
     capability, delete this folder and write the right one instead:
         rm -r .doctrina/changes/0269-hooks-find-doctrina-verify-gate-shows-the-result/specs/gates
         .doctrina/changes/0269-hooks-find-doctrina-verify-gate-shows-the-result/specs/<capability>/delta.md
     Delete this comment once the capability is confirmed. -->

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
  append-criterion [unverified] new signal — verified by `test/x.test.ts`
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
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
set-criterion 11: inspected
append-requirement ubiquitous: The system shall count a `[verified]` or `[property]` criterion as proven only by a test, a file a verify check runs, or a verify check it names, report one proven by any other file as verified by no test, and count a criterion marked `[inspected]` — proven by reading the file it cites — as covered and apart.
append-criterion [verified] A [verified] criterion citing only `AGENTS.md` fails `coverage --strict` as verified by no test; `[inspected]` on the same citation is covered and reported apart, in the JSON summary too; a test, a script a verify check runs and `verify:<check>` each prove a [verified] criterion; `inspected` is a mark `spec set` writes — verified by `packages/doctrina-cli/test/hooks-verify-e-criterios-inspecionados.test.js`.
replace-criterion 2: [verified] `doctrina coverage --strict` and `doctrina trace --strict` exit 0 against this repository — the gates hold on the framework itself — verified by `verify:coverage` and `verify:trace`.
bump-version minor
```
