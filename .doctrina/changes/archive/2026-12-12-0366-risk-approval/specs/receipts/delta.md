# Spec Delta — capability: receipts

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/receipts/spec.md`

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
append-requirement event: When a change's deltas touch a capability whose spec declares `**Risk:** high`, the system shall refuse `change tick` and `doctrina close`, and name the refusal in `change check`, until a person runs `doctrina change approve <id>` in an interactive terminal — which prints the plan and records the fingerprint of its cards (box state aside), scope additions and deltas — and shall treat the approval as fallen once that fingerprint changes; the guard hook shall ask before a write in such a change's scope while it is unapproved, and deny an agent's own `change approve` or `change unblock`.
append-criterion [verified] spec set accepts --risk high or normal only; with Risk: high an unapproved change is refused by tick, check and close, the hook asks before a write in its scope and denies the agent's approve and unblock, approve off a terminal records nothing; the fingerprint ignores ticks and moves with a new card; approved in a terminal (linux, through script) the tick runs, and a scope addition makes the approval fall — verified by `packages/doctrina-cli/test/o-risco-alto-pede-aprovacao.test.js`
append-header Source: `packages/doctrina-cli/src/lib/risk-approval.js`
bump-version minor
```
