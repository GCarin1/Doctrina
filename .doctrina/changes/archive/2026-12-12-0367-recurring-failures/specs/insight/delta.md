# Spec Delta — capability: insight

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/insight/spec.md`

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
append-requirement event: When a task's Verify fails or a close stops, the system shall log the failure in the git directory under a signature with change ids, paths, numbers and quoted values taken out; when one signature has stopped two changes or more and no person has settled it, `doctrina next` shall name it with the strongest fix in order — a test, a verify check, a rule, a skill — and `doctrina metrics --failures --resolve <key>` shall record it settled --by <kind>:<ref> or --skip with a reason in the versioned .doctrina/recurring.json.
append-criterion [verified] Two occurrences of one failure differing in ids, paths and numbers share a signature; one change's failure is listed once and not named by next, the same failure in a second change is recurring and named by next with the ladder; --resolve refuses a missing --by or --skip, an empty ref and an unknown key, records a settlement that removes it from next; a stopped close is logged — verified by `packages/doctrina-cli/test/a-falha-recorrente-vira-trava.test.js`
append-header Source: `packages/doctrina-cli/src/lib/failure-log.js`
bump-version minor
```
