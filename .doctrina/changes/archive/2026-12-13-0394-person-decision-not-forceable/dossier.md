# Dossier — 0394-person-decision-not-forceable

**A person's decision is not forceable: the approval of a high-risk change, its mandatory review, a confirmed finding and a stopped task hold change archive and close even with --force** · lane product

**Why.** A scratch run closed a change on a `Risk: high` capability with one flag: no approval, no review, a task open. The ledger recorded unchecked boxes and the dossier said "no approval was required". Archiving by hand was looser still: it never asked for the approval, even without `--force`. A safeguard an agent can lift by itself protects nothing, and a record that says the opposite of what happened is worse than none.

## What changed

- safeguards: When `doctrina close`, `change archive` or (for the approval) `change apply` meets a person's decision still pending — the approval or review of a high-risk change, a confirmed finding, a stopped task — the system shall refuse with or without `--force`; `--force --reason` in an interactive terminal shall record an exception for that plan in receipts.json, the ledger and the dossier.
- safeguards: When `doctrina close --force` goes past a failing task or a blocking scope, the ledger and the dossier shall say so.
- safeguards: If a high-risk change has no valid approval, then its dossier shall not say none was required.
- safeguards: If an agent's close, archive or apply carries --force and --reason, then the guard hook shall not let it run.
- safeguards: When a change's delta itself declares `Risk: high`, the system shall ask for the approval before applying it, as for a capability already high-risk.

## How it is known to work

- safeguards: Close, apply and archive refuse an unapproved high-risk change with and without --force, as they refuse a finding confirmed or not run and a stopped task; the exception falls when the plan changes, and the ledger and dossier tell what was forced past — `packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. a gate for the person's decisions on every path | `node --test packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js packages/doctrina-cli/test/gate-parity.test.js` | 1 |
| 2. the ledger, the dossier and the hook tell it | `node --test packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js` | 1 |
| 3. document it | `node scripts/check-docs.js` | 2 |

## Scope

- packages/doctrina-cli/src/lib/person-decisions.js
- packages/doctrina-cli/src/lib/gates.js
- packages/doctrina-cli/src/lib/risk-approval.js
- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/src/commands/close.js
- packages/doctrina-cli/test/gate-parity.test.js
- packages/doctrina-cli/src/lib/dossier.js
- packages/doctrina-cli/src/lib/secret-guard.js
- packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- README.md
- README.pt.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
