# Spec Delta — capability: safeguards

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/safeguards/spec.md`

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
append-requirement event: When `doctrina close`, `change archive` or (for the approval) `change apply` meets a person's decision still pending — the approval or review of a high-risk change, a confirmed finding, a stopped task — the system shall refuse with or without `--force`; `--force --reason` in an interactive terminal shall record an exception for that plan in receipts.json, the ledger and the dossier.
append-requirement event: When `doctrina close --force` goes past a failing task or a blocking scope, the ledger and the dossier shall say so.
append-requirement unwanted: If a high-risk change has no valid approval, then its dossier shall not say none was required.
append-requirement unwanted: If an agent's close, archive or apply carries --force and --reason, then the guard hook shall not let it run.
append-criterion [verified] Close, apply and archive refuse an unapproved high-risk change with and without --force, as they refuse a finding confirmed or not run and a stopped task; the exception falls when the plan changes, and the ledger and dossier tell what was forced past — verified by `packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js`
append-requirement event: When a change's delta itself declares `Risk: high`, the system shall ask for the approval before applying it, as for a capability already high-risk.
append-header Source: `packages/doctrina-cli/src/lib/person-decisions.js`
bump-version minor
```
