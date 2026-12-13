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
append-requirement event: When an outcome suite declares two modes or more — each with doctrina false (the same files, no Doctrina) or a prefix put before the request — the system shall run every case in each mode, judge a hidden_tests check by writing tests the agent never saw after it finished, report each mode's pass rate, mean time and defect rate, and with --save write the method, every run and the result per mode to .doctrina/experiments/<suite>-<date>.json; the commands a case runs shall not inherit Node's test-runner context.
append-criterion [verified] A modes object with one mode, or on a triage suite, is refused and this repository's five-task experiment suite is well formed with hidden tests; a fake agent's defect is found by the hidden test in both modes, direct runs without Doctrina and cards with the prefix, and --save keeps method, data and result — verified by `packages/doctrina-cli/test/o-experimento-compara-os-modos.test.js`
bump-version minor
```
