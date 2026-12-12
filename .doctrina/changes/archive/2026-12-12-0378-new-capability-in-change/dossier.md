# Dossier — 0378-new-capability-in-change

**A new capability is written inside its change** · lane product

**Why.** Dogfood 8, item 2. Eight comparison runs created a capability and met a contradiction: the playbook said `spec new`, then an ADDED delta with the full body; `spec new` with content wrote the spec at once, outside the change, and the ADDED delta no longer applied. `change delta` refused a capability with no spec. Each run improvised — a MODIFIED delta over a spec already written, a hand-written ADDED body, `spec new --force` to reset. The change is where a new capability belongs; the command that writes the other deltas now writes this one.

## What changed

- authoring: When doctrina change delta targets a capability with no spec, it shall build an ADDED delta from the spec template with the ops applied, which the close writes as the new spec.
- authoring: When doctrina spec new runs while a change is open, it shall say that a capability the change adds is written inside the change with change delta.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. ADDED body from ops, spec new note, playbook | `node --test packages/doctrina-cli/test/a-capability-nova-nasce-na-change.test.js packages/doctrina-cli/test/playbooks.test.js` | 1 |
| 2. Docs and changelog | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/change-ops.js
- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/src/commands/spec.js
- .doctrina/templates/playbooks/work.md.template
- packages/doctrina-cli/templates/playbooks/work.md.template
- packages/doctrina-cli/test/fixtures/playbooks/work.txt
- packages/doctrina-cli/test/fixtures/playbooks/work-ansi.txt
- packages/doctrina-cli/test/fixtures/playbooks/pinned.txt
- packages/doctrina-cli/test/fixtures/playbooks/thin.txt
- packages/doctrina-cli/test/a-capability-nova-nasce-na-change.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
