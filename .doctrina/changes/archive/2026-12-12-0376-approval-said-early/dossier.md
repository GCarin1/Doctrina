# Dossier — 0376-approval-said-early

**Approval is said where the agent looks** · lane product

**Why.** Dogfood 8, item 5. In the comparison runs the Haiku agents on a Risk: high capability met the approval only in `change check`: the work playbook said to implement, `next` said to complete the open tasks, and the close told them to tick boxes the tick refused without an approval. Two of them then tried to run `change approve` themselves. The approval is a person's step; it has to be said where the agent looks first.

## What changed

- gates: When doctrina work opens a change that touches a capability declaring Risk: high, it shall end with a line saying the plan needs a person's approval before implementation.
- gates: While an open change on a Risk: high capability has no valid approval, doctrina next shall name it as awaiting approval instead of its open tasks.
- gates: When doctrina close is run on a change missing its approval or a mandatory adversarial review, it shall name that first and stop with nothing written.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Approval said in work, next and close | `node --test packages/doctrina-cli/test/a-aprovacao-e-dita-cedo.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/work.js
- packages/doctrina-cli/src/lib/actions.js
- packages/doctrina-cli/src/commands/close.js
- packages/doctrina-cli/test/a-aprovacao-e-dita-cedo.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
