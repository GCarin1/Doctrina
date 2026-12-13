# Dossier — 0393-guard-fixture-replaces-every

**guard fixture replaces every field it was not told to keep, guard profile marks the fields it does not recognise, and only an unaltered generated copy is exempt from guard.data** · lane product

**Why.** A copy called synthetic still held real people: the command replaced what a detector recognised, and a column of names, addresses or balances went through as it was. A scratch run on a file of two clients showed both names in the copy, and the hook let the agent read it, because the exemption was the `.fixture.` in the file name — a real dump saved under that name passed too. Unsalted fakes added a third door: a CPF has a billion possible bases, so a fake derived from the value alone is reversible by trying them all.

## What changed

- safeguards: If a file is only named as a fixture, then the guard hook shall not exempt it from guard.data.
- safeguards: If the first row of a data file holds a number, a date or personal data, then doctrina guard profile and doctrina guard fixture shall not read it as field names.

## How it is known to work

- safeguards: --keep copies a field with its recognised personal data replaced and refuses a name the file does not have; a first row that is a record is replaced — `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
- safeguards: the hook asks before a data file is read, lets through the copy the command wrote, and asks again when real records are saved under that name; --trust is refused off a terminal — `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
- safeguards: profile prints no value and marks an unrecognised name as unclassified; the copy of a CSV, a TSV, a JSON, a JSONL and a text with names, addresses, balances, dates and notes holds none of the originals, its fakes pass their checks, and the same seed gives the same copy — `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. replace every value and report the fields' types | `node --test packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js` | 1 |
| 2. recognise a copy by its recorded content | `node --test packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js` | 1 |
| 3. document it | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/data-packs.js
- packages/doctrina-cli/src/commands/guard.js
- packages/doctrina-cli/src/lib/commands.js
- packages/doctrina-cli/src/lib/fixture-seal.js
- packages/doctrina-cli/src/lib/secret-guard.js
- packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- SECURITY.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
