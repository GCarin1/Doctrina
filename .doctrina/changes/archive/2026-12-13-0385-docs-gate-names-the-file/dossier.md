# Dossier — 0385-docs-gate-names-the-file

**The docs gate names the file to create** · lane product

**Why.** Dogfood 8, item 9. Four comparison runs added an environment variable in a project with no README and no docs folder; the docs gate refused with "document it in a README, or under docs/". Each created a README by guesswork, outside its cards, and the review then reported the README as a file no capability claims.

## What changed

- gates: When the docs gate refuses in a project with no README and no docs folder, its hint shall name README.md to create, the card line to add it to, and the Documented surface n/a declaration.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. The remedy | `node --test packages/doctrina-cli/test/o-gate-de-docs-nomeia-o-arquivo.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/docs-impact.js
- packages/doctrina-cli/test/o-gate-de-docs-nomeia-o-arquivo.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
