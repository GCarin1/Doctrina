# Dossier — 0372-adversarial-review

**Adversarial review with reproduction** · lane product

**Why.** Plan item 5.1. A reviewer asked whether a change is right answers that it looks good; nothing it says can be checked. Asked to break the change in fixed categories and to hand over a command that shows the break, it gives the close something to run: a reproduction that fails is a confirmed defect, and a claim without one stays an opinion. Run by a different model, the review does not share the blind spots of the one that implemented.

## What changed

- gates: When a change folder holds findings.md, doctrina close shall run each finding's Repro command before the apply and shall stop with nothing written when one exits non-zero.
- gates: While a change touches a capability whose spec declares Risk: high and has no findings.md, doctrina change check and doctrina close shall refuse it.
- gates: If a finding has no Repro command or names a category outside error-path, unproven-criterion, edge-case, contract-break and security, then the review shall report it as an opinion and shall not count it as a gate.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Parse findings.md with fixed categories and Repro, and write the reviewer brief | `node --test packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js` | 1 |
| 2. review --adversarial and --findings, close and check gates, workspace reviewer brief | `node --test packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js` | 1 |
| 3. Docs EN/PT, CHANGELOG and SECURITY.md | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/adversarial-review.js
- packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js
- packages/doctrina-cli/src/commands/review.js
- packages/doctrina-cli/src/commands/close.js
- packages/doctrina-cli/src/commands/change.js
- packages/doctrina-cli/src/lib/workspace-agents.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md
- SECURITY.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
