# Dossier — 0410-o-hook-nao-trava-o-agente

**A hook that cannot run doctrina does not lock the agent** · lane product

**Why.** A person's GitHub Copilot session (2026-12-21) was locked: every tool call, `doctrina prime` included, was "Denied by preToolUse hook from repo settings (hook errored)" until they deleted .claude/settings.json. Copilot runs the hooks in .claude/settings.json, denies a preToolUse hook that exits with anything but 0 or 2, and the 0.29 wrapper passed a doctrina missing from the hook's PATH on as exit 127 (1 under cmd). The guard also let Copilot's `view` of .env through.

## What changed

- safeguards: If the `doctrina` an installed secret-guard hook runs does not start or exits with anything but 0, then the system shall not exit the hook with anything but 0, which an agent reads as an errored hook and denies every tool call: it shall answer with a question to the person naming the exit and the install line.
- safeguards: The system shall read GitHub Copilot's tool calls in the guard hook — `view`, `create` and `edit` on `path`, as `Read`, `Write` and `Edit` — in the snake_case and the camelCase (`toolName`, `toolArgs`) payloads.
- safeguards: When `doctrina upgrade --write` finds a secret-guard wrapper that does not answer a doctrina that fails to start, the system shall replace it with the one this CLI writes.

## How it is known to work

- safeguards: a hook whose doctrina fails or is missing asks and exits 0; Copilot's view of .env is denied in both payload shapes; upgrade --write replaces the 0.29 wrapper — `packages/doctrina-cli/test/o-hook-nao-trava-o-agente.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Wrapper asks on a doctrina that does not start; guard reads Copilot's tools | `node --test packages/doctrina-cli/test/o-hook-nao-trava-o-agente.test.js packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js` | 1 |

## Scope

- .doctrina/templates/adapters/claude/.claude/settings.json.template
- .doctrina/templates/adapters/cursor/.cursor/hooks.json.template
- packages/doctrina-cli/templates
- packages/doctrina-cli/src/lib/adapters.js
- packages/doctrina-cli/src/lib/secret-guard.js
- packages/doctrina-cli/test/o-hook-nao-trava-o-agente.test.js
- .claude/settings.json
- .cursor/hooks.json
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
