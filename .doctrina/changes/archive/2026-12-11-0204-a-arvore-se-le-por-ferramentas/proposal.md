# Change 0204-a-arvore-se-le-por-ferramentas — a arvore se le por ferramentas

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:** doctrina maintainers
- **Lane:** product
- **Affects specs:** insight, validation, authoring, execution

## Why

An agent that speaks MCP still read the tree by composing shell lines. A
project that leans on a sibling repository cited its files by relative
paths that broke silently when a folder moved. A contract written against
another team's API description had no way to notice that the description
changed. A task's tier said how hard it was, and nothing said which model
that meant. And the primer read the same to a first-day user as to an
agent on its hundredth session.

## What

- `doctrina mcp`: a stdio MCP server with twelve read-only tools, each
  running the matching CLI command (`lib/mcp.js`).
- Config `workspaces`: `alias:/path` references in living documents are
  checked by `validate` (`lib/workspaces.js`).
- `doctrina contract pin <name> <file>...` and a `## Pins` section that
  every structural contract check holds by sha256 (`lib/pins.js`).
- `.doctrina/models.json`: `change next` prints the model a tier maps to,
  `validate` checks the file (`lib/models.js`).
- Config `voice` (`brief` trims `prime`) and `prime --tour`.
- The top-level help folds the global flags into one line.
- The adversarial review reads only a criterion's evidence clause, as
  `coverage` does, so a path that names the scenario is not taken as proof.

## Scope boundaries

- No MCP tool writes, and none runs a human act.
- Doctrina names no model and calls none; `models.json` is advice.

## Verification

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

None.
