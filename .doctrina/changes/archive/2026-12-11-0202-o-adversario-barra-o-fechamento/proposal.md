# Change 0202-o-adversario-barra-o-fechamento — o adversario barra o fechamento

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:** doctrina maintainers
- **Lane:** product
- **Affects specs:** execution, gates, skills

## Why

Every gate asked whether the change was finished; none asked whether it
would survive someone trying to break it. A criterion citing a test that
does not exist, an open question left in the proposal, or an `Affects
specs:` line that disagrees with the deltas reached the close and passed.
New skills were written without anyone asking whether they earned the
context they cost, and a `verify` check waiting on a port held the gate
open with no end.

## What

- `review --adversary <id>` attacks a change by fixed categories and
  records the findings in the change's `findings.json`; a material one
  left open blocks the close through the governance gate.
- `change waive <id> <finding> --reason`: a human act, like `approve`.
- The Skill Gate: `skill new --score "f,s,k,r,v,c"` refuses below 8 of 12
  unless `--force`; `--nature` scaffolds a three-case agent eval suite.
- `verify`: a per-check `timeout` that kills the process tree and reports
  HANG, and `--line`, one line per check.

## Scope boundaries

- The adversary reads the change's own artifacts only; it does not judge
  whether the code does what the spec says.
- A change never attacked carries no findings and the gate ignores it:
  the review is opt-in per change.

## Verification

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

None.
