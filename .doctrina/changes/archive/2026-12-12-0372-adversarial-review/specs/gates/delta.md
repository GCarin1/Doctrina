# Spec Delta — capability: gates

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/gates/spec.md`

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
append-requirement event: When a change folder holds findings.md, doctrina close shall run each finding's Repro command before the apply and shall stop with nothing written when one exits non-zero.
append-requirement state: While a change touches a capability whose spec declares Risk: high and has no findings.md, doctrina change check and doctrina close shall refuse it.
append-requirement unwanted: If a finding has no Repro command or names a category outside error-path, unproven-criterion, edge-case, contract-break and security, then the review shall report it as an opinion and shall not count it as a gate.
append-criterion close stops on a failing Repro and passes once it passes, verified by `packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js`
append-criterion a high-risk change without findings.md is refused by change check, verified by `packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js`
append-criterion a finding without a Repro is parsed as an opinion, verified by `packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js`
append-header Source: `packages/doctrina-cli/src/lib/adversarial-review.js`
bump-version minor
```
