# Dossier — 0382-affects-by-command

**Affects specs is corrected by a command** · lane product

**Why.** Dogfood 8, item 6. Five comparison runs removed a guessed delta and the proposal's Affects specs kept naming that capability; `change check` and the close refused on the mismatch, said to take it out of the header, and no command did. Each run edited the proposal by hand with Edit or sed.

## What changed

- authoring: When doctrina change fill is given --affects, it shall set the proposal's Affects specs header to the capabilities named.
- authoring: When the proposal's Affects specs disagrees with the change's deltas, the refusal shall name change fill --affects with the capabilities the deltas change.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. fill --affects and the refusal | `node --test packages/doctrina-cli/test/o-affects-tem-comando.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/src/lib/close-preflight.js
- packages/doctrina-cli/test/o-affects-tem-comando.test.js
- packages/doctrina-cli/test/o-preflight-ve-o-que-o-adversario-via.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
