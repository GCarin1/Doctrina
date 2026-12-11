# Change 0201-licoes-e-cadeia-de-autoridade — licoes e cadeia de autoridade

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:** doctrina maintainers
- **Lane:** product
- **Affects specs:** skills, insight, authoring


## Why

What an agent learns in one session was lost by the next, or written as a
skill nobody counted. Nothing said which source wins when a note in a skill
contradicts an ADR, and recording a small decision cost the same five
sections as a large one, so small decisions went unrecorded.

## What

- Lessons: `skill new <name> --lesson --domain <cap>`, `skill reinforce`,
  `skill audit` (promote, merge, stale); `lib/lessons.js`.
- `validate` refuses a lesson with `overrides:` and warns past
  `lesson_cap`; config options `lessons` and `lesson_cap`, read by one
  loader that validates every later option.
- Task packs carry a capability's lessons when `lessons` is true.
- The authority chain in `prime --rules` (ADR 0031).
- `decision new --light`: Context, Decision, Consequences.

## Scope boundaries

- A lesson is never promoted automatically: the report proposes, a person
  writes the requirement, ADR or skill.
- The skill template and plain skills are unchanged.

## Verification

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

None.
