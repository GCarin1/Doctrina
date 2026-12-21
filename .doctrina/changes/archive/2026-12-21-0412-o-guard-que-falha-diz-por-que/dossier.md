# Dossier — 0412-o-guard-que-falha-diz-por-que

**A guard that fails says why** · lane product

**Why.** A person on Windows with 0.29.3 (2026-12-21): `doctrina doctor` said the guard hook "exited 1 with no decision" and told them to install the CLI they had; the agent was still refused. A guard that throws exits 1, which Copilot reads as an errored hook, and the error never reached anyone.

## What changed

- safeguards: If the guard hook throws before it decides, then the system shall not exit the hook with a failure, which an agent reads as an errored hook: it shall ask the person, naming the error's message, and exit 0.
- safeguards: The system shall print, in `doctrina doctor`, the first line a guard hook that did not answer wrote, and shall name the update only for a CLI that has no guard command.

## How it is known to work

- safeguards: a guard that throws asks with its error and exits 0; doctor prints what a failing hook said and asks a current CLI for its error, not an update — `packages/doctrina-cli/test/o-guard-que-falha-diz-por-que.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Hook answers on a throw; doctor shows its error | `node --test packages/doctrina-cli/test/o-guard-que-falha-diz-por-que.test.js packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/secret-guard.js
- packages/doctrina-cli/src/lib/guard-probe.js
- packages/doctrina-cli/test/o-guard-que-falha-diz-por-que.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
