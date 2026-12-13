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
append-requirement event: When the doctrina an installed guard hook runs has no guard command, the hook shall ask the person on each call, naming the command that updates it, in sh, cmd and PowerShell alike.
append-requirement event: When `doctrina doctor` runs on a project with the guard hook installed, the system shall send a harmless call to the doctrina the hook runs, and shall warn with the update command when no decision comes back; a hook of the earlier form is named with `doctrina upgrade --write`, which replaces it in place.
append-criterion [verified] with an older doctrina first on the PATH the claude and the cursor hook exit 0 and ask, naming the update, and with a current one they deny .env; doctor tells the two apart by the answer; an earlier hook is replaced once and a person's wrapper stays — verified by `packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js`
append-header Source: `packages/doctrina-cli/src/lib/guard-probe.js`
bump-version minor
```
