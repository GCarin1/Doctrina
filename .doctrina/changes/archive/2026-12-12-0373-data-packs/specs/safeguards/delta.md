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
append-requirement event: When guard.packs names br, doctrina guard scan shall report a CPF or a CNPJ only when its check digits hold, and a phone with +55 or an area code in parentheses, as personal data.
append-requirement event: When an agent reads, searches or names in a command a file under guard.data, the guard hook shall ask the person, naming doctrina guard fixture for that file.
append-requirement ubiquitous: doctrina guard profile shall report which fields of a data file hold which kind of personal data with counts, and doctrina guard fixture shall write a synthetic copy whose fakes keep the format and pass the same checks.
append-requirement unwanted: If guard.packs names a pack that does not exist, then the guard configuration shall report an error and shall not drop it in silence.
append-criterion CPF and CNPJ check digits decide a finding, verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
append-criterion the hook asks before a data file is read and lets the fixture copy through, verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
append-criterion profile prints no value and fixture fakes pass their checks, verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
append-header Source: `packages/doctrina-cli/src/lib/data-packs.js`
bump-version minor
```
