# Dossier — 0380-help-and-next-point-right

**Subcommand help and the apply's next step point at the right thing** · lane product

**Why.** Dogfood 8, items 11 and 14. A QA run read `Next: doctrina change archive` after `change apply` while AGENTS.md says the close is the definition of done; the archive is the one path past verify, coverage and the docs gate. Four runs typed `doctrina change tick --help` and read the help of all thirteen subcommands to find the one they asked for.

## What changed

- cli: When --help follows a command and one of its subcommands, the CLI shall print that subcommand's entry and the command that prints the whole help.
- cli: When doctrina change apply applies a change outside a close, it shall name doctrina close as the next step.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Subcommand help and the apply's next step | `node --test packages/doctrina-cli/test/a-ajuda-do-subcomando.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/index.js
- packages/doctrina-cli/src/lib/help-text.js
- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/src/commands/close.js
- packages/doctrina-cli/test/a-ajuda-do-subcomando.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
