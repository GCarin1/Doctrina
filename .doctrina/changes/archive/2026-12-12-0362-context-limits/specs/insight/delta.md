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
append-requirement event: When `doctrina context --check` runs, the system shall measure what a session opens with, the files an agent loads every turn, the largest rendered task card of an open change and the largest capability pack, each against "context_limits" in .doctrina/config.json, and exit with the gate class when one is over its limit, naming how to cut or raise it; `--write` shall set a missing limit and lower one the use has fallen under, never raising one nor lowering one raised with a reason, and `--raise <scenario>=<n>` shall require a reason and keep it beside the limit.
append-criterion [verified] A new project measures every scenario but the card, --write sets the limits, an AGENTS.md grown past its limit fails naming --raise, --write does not raise it, --raise without a reason is refused and with one passes and records it, and a later --write lowers the limits it set but keeps the raised one — verified by `packages/doctrina-cli/test/o-contexto-tem-orcamento-que-reprova.test.js`
append-header Source: `packages/doctrina-cli/src/lib/context-budget.js`
bump-version minor
```
