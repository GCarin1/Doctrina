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
append-requirement event: When `doctrina close <id>` runs verify, the system shall pass it the capabilities the change's deltas touch and those whose Depends on names one of them, and verify shall skip a check whose declared `capabilities` are all outside that set, naming it as not this change's; a check with no declared capabilities, a change with no delta and a plain `doctrina verify` shall run every check, and a declared capability with no spec shall be refused (ADR 0040).
append-criterion [verified] A close on the AI capability skips the database check and names it while the AI check and the undeclared one run; a close on the database runs its check and the API's, which depends on it, and names the rerun with --only; a plain verify runs every check; a capability with no spec is refused — verified by `packages/doctrina-cli/test/verify-do-close-roda-os-checks-das-capabilities.test.js`
append-header Source: `packages/doctrina-cli/src/lib/verify-scope.js`
bump-version minor
```
