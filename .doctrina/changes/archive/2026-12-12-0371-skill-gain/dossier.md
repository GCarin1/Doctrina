# Dossier — 0371-skill-gain

**A skill stays when it proves a gain: eval --skill measures it with and without** · lane product

**Why.** Any skill was accepted; this repository has 24 and none has a measured gain. One more skill looks free and is not: it takes context and competes for attention. A library that knows which of its skills work can stay small.

## What changed

- skills: When `doctrina eval --skill <name>` runs with an agent command, the system shall run the skill's outcome cases from .doctrina/evals/skills/<name>.json with the skill installed where the agent reads skills and without it, compare the pass rate and the tokens the agent reports, and keep the verdict — gain for a higher pass rate, or the same with 10% fewer tokens — beside the cases; `doctrina skill list` shall mark each skill gain, no gain or not measured, and `doctrina doctor` shall name the skills measured with no gain.

## How it is known to work

- skills: The verdict counts a higher pass rate, or 10% fewer tokens at the same rate, as a gain and reads tokens from JSON usage lines; a skill without cases is refused; a fake agent that needs the skill gives a gain with its tokens and one that ignores it no gain; skill list marks both and doctor names the one with no gain — `packages/doctrina-cli/test/a-skill-prova-o-ganho.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. The verdict, the install in the throwaway project and eval --skill | `node --test packages/doctrina-cli/test/a-skill-prova-o-ganho.test.js` | 1 |
| 2. skill list marks and doctor names | `node --test packages/doctrina-cli/test/a-skill-prova-o-ganho.test.js` | 1 |
| 3. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/skill-gain.js
- packages/doctrina-cli/src/lib/eval-outcome.js
- packages/doctrina-cli/src/commands/eval.js
- packages/doctrina-cli/test/a-skill-prova-o-ganho.test.js
- packages/doctrina-cli/src/commands/skill.js
- packages/doctrina-cli/src/commands/doctor.js
- packages/doctrina-cli/src/lib/gates.js
- docs/**
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
