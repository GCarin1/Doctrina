# Dossier — 0384-secret-hint-names-placeholders

**The secret hint names the placeholder words** · lane product

**Why.** Dogfood 8, item 8. Two comparison runs wrote a fake key in a test — `"chave-de-teste"`, `"chave-de-teste-fake"`, `"sk_test_exemplo_000"` — and the close failed on the secret scan. Its hint named only guard.allow; the run found the EXAMPLE rule in `guard --help` after three tries.

## What changed

- safeguards: If a secret-shaped value carries FAKE, DUMMY, EXAMPLE, PLACEHOLDER or CHANGEME, then doctrina guard scan shall not report it as a secret.
- safeguards: When doctrina guard scan reports a secret, its hint shall name the placeholder words a test's fake value can carry.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Placeholder words and hint | `node --test packages/doctrina-cli/test/o-segredo-falso-diz-que-e.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/secret-guard.js
- packages/doctrina-cli/src/commands/guard.js
- packages/doctrina-cli/test/o-segredo-falso-diz-que-e.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
