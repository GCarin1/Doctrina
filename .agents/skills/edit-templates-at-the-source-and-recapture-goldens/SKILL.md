---
name: edit-templates-at-the-source-and-recapture-goldens
description: "Change a template or playbook in `.doctrina/templates/` (the source, not the shipped copy), make its examples obey the rules they teach, and recapture the playbook goldens with the test's own invocations. Use when: The task edits anything a scaffold or playbook prints — a file under .doctrina/templates/ or packages/doctrina-cli/templates/, a playbook token in src/commands/work.js or intake.js — or test/playbooks.test.js fails byte-for-byte."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/edit-templates-at-the-source-and-recapture-goldens.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — edit-templates-at-the-source-and-recapture-goldens

## When to use this skill

- Editing a proposal, tasks, delta, spec or product template, or a playbook
  (`work`, `chore`, `bootstrap`, `absorb`).
- Changing text a playbook renders from code (`STEP3_INTRO`, `guessNote`).
- `test/playbooks.test.js` reports a golden mismatch.

## Why

- **Two copies exist.** `.doctrina/templates/` is the source a checkout
  reads; `packages/doctrina-cli/templates/` is the copy `npm pack` ships,
  rewritten by `prepack` (`scripts/copy-templates.js`). An edit made only to
  the shipped copy is lost at the next pack; one grep that lands there
  looks like it worked.
- **Examples are instructions.** Agents copy examples literally: for rounds
  the ops example showed an `[unverified]` criterion citing proof, and
  agents wrote exactly that (change 0294).
- **Goldens pin every byte.** A one-line template change fails four or five
  goldens; recapturing them by hand invites drift.

## Procedure

1. Edit under `.doctrina/templates/`. Never under
   `packages/doctrina-cli/templates/` (check with `git diff --stat`).
2. Check each example against the rule it illustrates: a criterion with a
   citation is `[verified] … — verified by \`…\``; an unproven one has no
   citation; commands are ones the CLI accepts today.
3. Run `node --test test/playbooks.test.js` (from `packages/doctrina-cli`).
4. Recapture the goldens with the SAME invocations the test runs — a fresh
   `init --project-name Acme`, `spec new billing`, then `work "add a billing
   invoice export"`, `work --chore "tidy the CI matrix" --id 0002-chore`,
   `work --capability billing "pin the billing capability" --id
   0003-pinned`, `work fix --id 0005-thin`, the bootstrap `intake --text`,
   and the ANSI `work x --resume …` with `FORCE_COLOR=1` — writing stdout to
   `test/fixtures/playbooks/<name>.txt`. Read the diff: only your lines move.
5. Add a paragraph to the header of `test/playbooks.test.js` naming the
   change and what it rewrote, as each earlier recapture did.
6. If the template is one a golden does not cover, assert its new words in
   the change's own test.

## Anti-patterns

- Recapturing a golden without reading its diff — that is how an
  unintended rewording ships.
- A template comment that tells the agent to do by hand what a command
  does.
- A playbook line that ends on a colon pointing at a block that moved.

## Related material

- Skill `check-the-line-ending-before-patching`.
- Skill `keep-docs-en-pt-parity` (docs change with the template).
- Changes 0278, 0294, 0303.
