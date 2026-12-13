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
append-requirement ubiquitous: The lane classifier shall read incident symptoms — an HTTP 5xx, an outage, a job that did not run or stopped, memory or disk running out, a latency spike, "since the deploy", "in production" — as runtime signals, shall weigh an imperative verb that opens the request above the domain nouns after it (an authoring verb toward product, a maintenance verb toward chore), and shall read renaming a command, flag, endpoint or field as a product change.
append-requirement ubiquitous: This repository shall keep a held-out triage suite apart from the suite the classifier's rules are tuned against — no prompt in both, written before a tuning round and not consulted during it — each with its own floor in `verify`.
append-criterion [verified] Incident symptoms in English and Portuguese read as runtime; an opening authoring verb beats the deploy-job nouns, an opening maintenance verb reads chore, renaming a command reads product; the 100-case tuning suite holds 95% and the 50-case held-out suite, sharing no prompt with it, holds its measured floor — verified by `packages/doctrina-cli/test/o-classificador-le-o-sintoma.test.js`
bump-version minor
```
