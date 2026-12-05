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
append-requirement ubiquitous: A criterion's citation may say where its proof runs — "(on windows|linux|macos)" or "(needs ENV_VAR)" — and `doctrina coverage` shall keep such a criterion covered while saying, on a machine that cannot run it, that it was not run here (ADR 0038).
append-requirement event: When a verify check declares "on" for platforms other than this one, `doctrina verify` shall list it as not run here instead of running it, and when a check declares "needs" an environment variable that is unset, `doctrina verify` shall fail that check (ADR 0038).
append-requirement unwanted: If a covered criterion cites a file git ignores, then `doctrina coverage --strict` shall not count it as proven (ADR 0038).
append-criterion [verified] Coverage says a proof on another platform or needing an unset variable was not run here and refuses a proof git ignores; verify lists a check for another platform and fails one whose environment is missing — verified by `packages/doctrina-cli/test/prova-que-roda-em-outro-lugar.test.js`
bump-version minor
```
