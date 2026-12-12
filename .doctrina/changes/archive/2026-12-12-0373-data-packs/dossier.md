# Dossier — 0373-data-packs

**Personal-data packs, data zones, profile and fixture** · lane product

**Why.** Plan item 0.3. The guard knew one kind of personal data, the e-mail. A Brazilian project's exposure is a CPF in a fixture, a CNPJ in a dump, a phone in a log — and an agent that reads a file of real records sends them to the model provider. A pattern by shape alone would flag every eleven-digit order number, so the check digits decide; and the way out of reading the real file is a synthetic copy that keeps formats and joins.

## What changed

- safeguards: When guard.packs names br, doctrina guard scan shall report a CPF or a CNPJ only when its check digits hold, and a phone with +55 or an area code in parentheses, as personal data.
- safeguards: When an agent reads, searches or names in a command a file under guard.data, the guard hook shall ask the person, naming doctrina guard fixture for that file.
- safeguards: doctrina guard profile shall report which fields of a data file hold which kind of personal data with counts, and doctrina guard fixture shall write a synthetic copy whose fakes keep the format and pass the same checks.
- safeguards: If guard.packs names a pack that does not exist, then the guard configuration shall report an error and shall not drop it in silence.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Packs with check-digit validators, profile and fixture in data-packs.js | `node --test packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js` | 1 |
| 2. Scan and hook read guard.packs and guard.data; guard profile and fixture subcommands | `node --test packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js` | 1 |
| 3. Docs EN/PT, READMEs, npm README, AGENTS template surface and CHANGELOG | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/data-packs.js
- packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js
- packages/doctrina-cli/src/lib/secret-guard.js
- packages/doctrina-cli/src/commands/guard.js
- packages/doctrina-cli/src/lib/commands.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- README.md
- README.pt.md
- docs/en/README.md
- docs/pt/README.md
- packages/doctrina-cli/README.md
- .doctrina/templates/AGENTS.md.template
- packages/doctrina-cli/templates/AGENTS.md.template
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
