# Dossier — 0392-workspace-docs-archive-deliveries

**workspace list --docs shows the archive and the deliveries** · lane product

**Why.** Dogfood 8, item 21. The workspace run asked whether its documents are visible from the workspace: `workspace list --docs` showed specs, open changes and decisions, and the changes it had closed and the delivery it had run were found only under `projects/<name>/.doctrina/changes/archive/` and `deliveries/`, by path.

## What changed

- workspace: When doctrina workspace list runs with --docs, it shall list each project's latest archived changes with their folders and every delivery with its status and folder.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Archive and deliveries in --docs | `node --test packages/doctrina-cli/test/o-orquestrador-ve-os-cartoes.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/workspace.js
- packages/doctrina-cli/src/commands/workspace.js
- packages/doctrina-cli/test/o-orquestrador-ve-os-cartoes.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
