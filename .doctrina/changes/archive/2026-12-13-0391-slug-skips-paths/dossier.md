# Dossier — 0391-slug-skips-paths

**A change id skips the words of a path** · lane product

**Why.** Dogfood 8, item 17. Most comparison runs got ids like `0001-precodetexto-texto-src-preco-texto-js` and `0001-cobrar-total-src-pagamento-js`: the id keeps four content words, and a file path in the request spent them on `src` and `js`.

## What changed

- authoring: When doctrina work derives a change id from a request that names a file path, it shall count the path as the file's name, without its directory and extension words.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Path-free slug | `node --test packages/doctrina-cli/test/o-id-ignora-o-caminho.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/lexicon.js
- packages/doctrina-cli/test/o-id-ignora-o-caminho.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
