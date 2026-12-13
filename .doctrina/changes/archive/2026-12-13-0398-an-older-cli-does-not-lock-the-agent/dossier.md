# Dossier — 0398-an-older-cli-does-not-lock-the-agent

**An older CLI does not lock the agent** · lane product

**Why.** The guard hook runs the `doctrina` the PATH finds. One older than the guard answers "unknown command" and exits 2, and exit 2 from a hook means "refuse": a teammate who pulled a project with the hook and had not updated lost every tool of the agent, with a message that named neither the cause nor the remedy. Comparing versions does not find it either, since the published 0.28.0 has no guard and this checkout carries the same number. On Windows doctor also named a link to the same folder as another install, because the drive letter was typed in lower case.

## What changed

- safeguards: When the doctrina an installed guard hook runs has no guard command, the hook shall ask the person on each call, naming the command that updates it, in sh, cmd and PowerShell alike.
- safeguards: When `doctrina doctor` runs on a project with the guard hook installed, the system shall send a harmless call to the doctrina the hook runs, and shall warn with the update command when no decision comes back; a hook of the earlier form is named with `doctrina upgrade --write`, which replaces it in place.

## How it is known to work

- gates: A whole `doctor` run is one CLI invocation — proved by the usage log, which recorded four before this — and its rows agree with the commands that render the same collections; the one process it starts is the doctrina an installed guard hook runs, asked for a `guard hook` decision and for no gate — `packages/doctrina-cli/test/doctor-in-process.test.js`
- safeguards: with an older doctrina first on the PATH the claude and the cursor hook exit 0 and ask, naming the update, and with a current one they deny .env; doctor tells the two apart by the answer; an earlier hook is replaced once and a person's wrapper stays — `packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. the hook asks when its doctrina has no guard | `node --test packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js` | 1 |
| 2. doctor asks the doctrina the hook runs | `node --test packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js packages/doctrina-cli/test/o-doctor-nomeia-o-binario-que-roda.test.js` | 1 |
| 3. document it | `node scripts/check-docs.js` | 1 |

## Scope

- .doctrina/templates/adapters/claude/.claude/settings.json.template
- .doctrina/templates/adapters/cursor/.cursor/hooks.json.template
- packages/doctrina-cli/src/lib/adapters.js
- packages/doctrina-cli/src/commands/upgrade.js
- packages/doctrina-cli/src/lib/guard-probe.js
- packages/doctrina-cli/src/commands/doctor.js
- packages/doctrina-cli/src/lib/install.js
- packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
