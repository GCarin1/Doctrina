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
append-requirement unwanted: If the `doctrina` an installed secret-guard hook runs does not start or exits with anything but 0, then the system shall not exit the hook with anything but 0, which an agent reads as an errored hook and denies every tool call: it shall answer with a question to the person naming the exit and the install line.
append-requirement ubiquitous: The system shall read GitHub Copilot's tool calls in the guard hook — `view`, `create` and `edit` on `path`, as `Read`, `Write` and `Edit` — in the snake_case and the camelCase (`toolName`, `toolArgs`) payloads.
append-requirement event: When `doctrina upgrade --write` finds a secret-guard wrapper that does not answer a doctrina that fails to start, the system shall replace it with the one this CLI writes.
append-criterion [verified] a hook whose doctrina fails or is missing asks and exits 0; Copilot's view of .env is denied in both payload shapes; upgrade --write replaces the 0.29 wrapper — verified by `packages/doctrina-cli/test/o-hook-nao-trava-o-agente.test.js`
bump-version minor
```
