# Change 0203-o-guarda-nega-antes-da-ferramenta — o guarda nega antes da ferramenta

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:** doctrina maintainers
- **Lane:** product
- **Affects specs:** guard

## Why

A governed change states what it may write and run, and the close checks
it afterwards — after the agent has already read the credentials file,
written outside the scope, or run `doctrina change approve` on the
person's behalf. Nothing looked for a secret in a file, a message or an
edit before it left the machine.

## What

- `doctrina guard scan|check|hook` (`lib/guard.js`):
  secrets are errors, e-mail addresses and home paths are warnings,
  excerpts are masked; config `guard` adds patterns, allow globs and
  protected zones.
- `guard hook` answers an agent's pre-tool-use call in its own format and
  denies protected zones, writes and commands outside a governed scope,
  edits carrying a secret, and the human acts.
- `doctrina hooks install --agent claude|cursor` merges that hook into
  the agent's settings (`lib/agent-hooks.js`).
- This repository runs `guard scan` in `verify` and CI.

## Scope boundaries

- The guard reads patterns; it does not decide whether a match is a real
  credential. A project silences a known fixture with `allow`.
- The hook needs the agent to call it: an agent without hooks is still
  held only by the close.

## Verification

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

None.
