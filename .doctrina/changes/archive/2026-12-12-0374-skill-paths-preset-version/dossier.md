# Dossier — 0374-skill-paths-preset-version

**Skills by path on the card; preset version and origin** · lane product

**Why.** Plan item 5.3. A skill an agent has to remember to load is a skill it forgets: the card is what an executor reads, so the skill for the files it touches belongs there, inside the budget the card already answers to. And a company's preset changes after a project is laid from it; with no version recorded, nothing tells the project its house moved on.

## What changed

- skills: When a task card's Files line names a file that a skill's paths frontmatter matches, the card shall carry that skill, whole while the card budget has room and as one pointer line with its file when it does not.
- skills: When a preset is laid over a project, the project's config shall record the preset's name, version and origin.
- skills: When the preset at the recorded origin carries a newer version than the one recorded, doctrina doctor shall warn and name doctrina upgrade --preset <origin> --write.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Skills by path on the card, inside the card budget | `node --test packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js` | 1 |
| 2. Preset version and origin recorded; doctor names a newer version | `node --test packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js` | 1 |
| 3. Docs EN/PT and CHANGELOG | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/skill-paths.js
- packages/doctrina-cli/src/lib/task-card.js
- packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js
- .doctrina/skills/add-cli-command.md
- .doctrina/skills/keep-docs-en-pt-parity.md
- packages/doctrina-cli/src/lib/preset.js
- packages/doctrina-cli/src/commands/doctor.js
- packages/doctrina-cli/src/lib/gates.js
- packages/doctrina-cli/test/um-preset-leva-a-casa-da-organizacao.test.js
- docs/en/skills.md
- docs/pt/skills.md
- docs/en/templates.md
- docs/pt/templates.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
