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
append-requirement unwanted: If a file is only named as a fixture, then the guard hook shall not exempt it from guard.data.
append-requirement unwanted: If the first row of a data file holds a number, a date or personal data, then doctrina guard profile and doctrina guard fixture shall not read it as field names.
append-criterion [verified] --keep copies a field with its recognised personal data replaced and refuses a name the file does not have; a first row that is a record is replaced — verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
replace-requirement ubiquitous 6: doctrina guard profile shall report which fields of a data file hold which kind of personal data, with counts, and which are free text no detector recognises, and never a value; doctrina guard fixture shall write a copy in which every value is replaced by a fake of its type — recognised data by one that keeps the format and passes the same checks — except in the fields the person names with --keep, where recognised personal data is replaced all the same.
replace-requirement event 9: When an agent reads, searches or names in a command a file under guard.data, the guard hook shall ask the person, naming doctrina guard fixture for that file; a synthetic copy is exempt only while its content is what doctrina guard fixture recorded in the git directory, or what a person recorded with --trust in an interactive terminal.
replace-criterion 7: [verified] the hook asks before a data file is read, lets through the copy the command wrote, and asks again when real records are saved under that name; --trust is refused off a terminal — verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
replace-criterion 8: [verified] profile prints no value and marks an unrecognised name as unclassified; the copy of a CSV, a TSV, a JSON, a JSONL and a text with names, addresses, balances, dates and notes holds none of the originals, its fakes pass their checks, and the same seed gives the same copy — verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
append-header Source: `packages/doctrina-cli/src/lib/fixture-seal.js`
bump-version minor
```
