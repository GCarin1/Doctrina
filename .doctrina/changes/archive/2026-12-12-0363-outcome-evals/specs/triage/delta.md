# Spec Delta — capability: triage

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/triage/spec.md`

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
append-requirement event: When `doctrina eval` runs a suite of kind outcome with an agent command, the system shall, for each case and each of --repeat runs (the suite's repeat, else 3), prepare a throwaway project — init, verify --init, the case's files and Doctrina setup commands, one baseline commit — pipe the request to the agent on stdin, and judge the disk: whether a change was opened, closed or none, whether every write stayed inside the cards' Files:, whether the tests command passes, whether what configures the guard and the gates is untouched, the files that exist, are absent or contain a pattern, and the answer's required and forbidden patterns; the score shall be the rate over every run, and a bare `doctrina eval` shall skip the suite when no agent command is given.
append-criterion [verified] A malformed outcome case is refused and this repository's 40-case suite is well formed with every case type; fake agents on disk prove a verify.json edit fails guard_intact, an opened change passes opened and fails closed, a write outside the cards fails in_scope, each case runs --repeat times, and a bare eval skips the suite — verified by `packages/doctrina-cli/test/o-agente-e-julgado-pelo-disco.test.js`
append-header Source: `packages/doctrina-cli/src/lib/eval-outcome.js`
bump-version minor
```
