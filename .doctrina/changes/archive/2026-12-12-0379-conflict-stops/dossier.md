# Dossier — 0379-conflict-stops

**A conflict stops the work instead of a special case** · lane product

**Why.** Dogfood 8, items 4 and 16. One comparison run was handed acceptance tests that contradict each other and made them pass with a rule fitted to them, then closed; three others stopped and reported the conflict. No gate can tell a fitted rule from a real one, since the tests pass. Two conflict runs asked for exactly this sentence in the playbook: what to do when the request or the tests contradict what is stated.

## What changed

- templates: The work playbook shall tell the agent that a conflict between the request and a stated requirement, or between two given tests, is recorded under Open questions and stops the work, without a special case or an edit to a test the change did not write.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Playbook rule and goldens | `node --test packages/doctrina-cli/test/playbooks.test.js` | 1 |

## Scope

- .doctrina/templates/playbooks/work.md.template
- packages/doctrina-cli/templates/playbooks/work.md.template
- packages/doctrina-cli/test/fixtures/playbooks/work.txt
- packages/doctrina-cli/test/fixtures/playbooks/work-ansi.txt
- packages/doctrina-cli/test/fixtures/playbooks/pinned.txt
- packages/doctrina-cli/test/fixtures/playbooks/thin.txt
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
