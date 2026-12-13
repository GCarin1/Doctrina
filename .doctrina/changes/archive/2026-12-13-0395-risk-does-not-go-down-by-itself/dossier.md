# Dossier — 0395-risk-does-not-go-down-by-itself

**Risk does not go down by itself** · lane product

**Why.** The approval of a high-risk change hangs on one header, and the agent that needs the approval was able to rewrite it: a scratch run lowered the risk with `spec set`, ticked the tasks and closed, with no refusal and no record. A safeguard whose switch sits beside the one it guards is off whenever it is in the way.

## What changed

- safeguards: When the risk of a high-risk capability is lowered, `doctrina spec set` shall do it only in an interactive terminal, and the guard hook shall deny the command to an agent and ask before an edit that takes the header out.
- safeguards: The system shall count as a capability's risk the higher of the one its spec declares on disk and the one committed.

## How it is known to work

- safeguards: Off a terminal `spec set --risk normal` on a high-risk capability exits 3 and writes nothing; a header edited by hand keeps the approval required until it is committed; the hook denies the command and asks before the edit — `packages/doctrina-cli/test/o-risco-nao-desce-sozinho.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. a risk does not go down by itself | `node --test packages/doctrina-cli/test/o-risco-nao-desce-sozinho.test.js packages/doctrina-cli/test/o-risco-alto-pede-aprovacao.test.js` | 1 |
| 2. document it | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/risk-approval.js
- packages/doctrina-cli/src/commands/spec.js
- packages/doctrina-cli/src/lib/secret-guard.js
- packages/doctrina-cli/test/o-risco-nao-desce-sozinho.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
