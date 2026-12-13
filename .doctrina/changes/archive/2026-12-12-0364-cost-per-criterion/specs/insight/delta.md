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
append-requirement event: When `doctrina metrics --cost` runs, the system shall report, per change with cost data and per lane, the tokens spent, the tasks accepted at the first run of their Verify and the tokens per proven criterion — read from the local ledger (the console's agent result events, kept when the project sets "cost": "record") and from an agent session log named with --session, whose turns are charged to the change the latest doctrina command named — keeping with --record only token counts, the model and the change id in the git directory, and reporting a change with no data as not measured, never as zero.
append-criterion [verified] A session log is split by the change the latest doctrina command named and keeps no text; metrics --cost reads not measured with no data, shows tokens per proven criterion and first-try tasks from a named session without recording it, records it once with --record keeping numbers only, and refuses a missing file; the console's result event carries the usage — verified by `packages/doctrina-cli/test/o-custo-e-por-criterio-provado.test.js`
append-header Source: `packages/doctrina-cli/src/lib/cost-ledger.js`
bump-version minor
```
