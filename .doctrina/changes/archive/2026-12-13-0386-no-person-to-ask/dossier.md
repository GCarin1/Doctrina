# Dossier — 0386-no-person-to-ask

**The playbooks say what to do with nobody to ask** · lane product

**Why.** Dogfood 8, item 12. Three dogfood runs met a playbook line asking the person — which capabilities are critical, the open questions before closing the absorb, an independent reviewer — in a session where nobody was there to answer. Each decided on its own and logged it as friction; the playbook can say what to do instead.

## What changed

- templates: Each playbook that asks the person a question shall say what a session with nobody to answer does instead.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Playbook guidance and goldens | `node --test packages/doctrina-cli/test/playbooks.test.js` | 1 |

## Scope

- .doctrina/templates/playbooks/bootstrap.md.template
- .doctrina/templates/playbooks/absorb.md.template
- .doctrina/templates/playbooks/work.md.template
- packages/doctrina-cli/templates/playbooks/bootstrap.md.template
- packages/doctrina-cli/templates/playbooks/absorb.md.template
- packages/doctrina-cli/templates/playbooks/work.md.template
- packages/doctrina-cli/test/fixtures/playbooks/bootstrap.txt
- packages/doctrina-cli/test/fixtures/playbooks/work.txt
- packages/doctrina-cli/test/fixtures/playbooks/work-ansi.txt
- packages/doctrina-cli/test/fixtures/playbooks/pinned.txt
- packages/doctrina-cli/test/fixtures/playbooks/thin.txt
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
