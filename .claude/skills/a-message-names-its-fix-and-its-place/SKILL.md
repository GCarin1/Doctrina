---
name: a-message-names-its-fix-and-its-place
description: "Write every error, warning and advice line so it names the file and line, the command that fixes it, and whether it stops anything — and never contradicts the next check. Use when: The task adds or changes an error, a warn, a hint, an advisory line, or a next/handoff recommendation that an agent reads and must act on."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/a-message-names-its-fix-and-its-place.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — a-message-names-its-fix-and-its-place

## When to use this skill

- A new `error:`, `warn:`, `hint:` or `!` advice line, in any command.
- A recommendation in `next`, `handoff`, `prime` or a playbook.
- A dogfood report says "I had to guess where", "I did not know if it
  was mandatory", or "the tool told me X and then refused X".

## Why

The five dogfood rounds lost most of their time not to missing features
but to messages that stopped one step short:

- "commands: verify" with no file — the agent searched what it had written
  for the one mention that tripped the docs gate (change 0305).
- "Maturity still says 60 dias" — it did not know whether the close would
  stop on it (change 0305 added "advice only").
- `next` recommended the very close that had just stopped at coverage
  (change 0300).
- the coverage line said "keep it [unverified] as declared debt", and the
  close then refused exactly that (change 0299).
- `spec set --implementation auto` wrote a bare `planned` that the next
  `validate` warned about (change 0296).

## Procedure

1. **Name the place.** A finding about a file says `path:line`, relative to
   the project root (`.doctrina/specs/pausa/spec.md:49`). A gate that read a
   name out of authored text says where it read it.
2. **Name the fix as a command or an edit**, exactly as the agent types it:
   `doctrina spec set pausa --criterion "1:verified:test/x.test.js"`, not
   "mark the criterion verified".
3. **Say whether it stops anything.** An advisory line says so ("advice only
   — the close does not stop on these"); a gate says what it refuses and
   what was NOT written ("nothing was written").
4. **Run the next check against your advice.** If the remedy you print were
   followed literally, does the next command the agent runs (validate,
   coverage, close) accept it? If not, the two messages contradict; change
   one of them in the same change.
5. **Recommend only what will pass.** `next` and playbooks consult the gate
   the recommended command will meet (`closeCoverageGaps`,
   `checkTransition`) and name its blocker instead of the command.
6. Assert the message in a test, by its words: the fix and the place, not
   just the exit code.

## Anti-patterns

- A count with no list ("2 uncommitted paths" without the paths).
- "Delete this comment once confirmed" when a command already removes it —
  agents deleted the RANKED GUESS comment by hand for three rounds.
- A remedy that only exists in the docs: if the CLI knows the fix, print it.
- Advice and a gate in the same voice: the reader cannot tell which one
  blocks.

## Related material

- Skill `a-remedy-follows-the-kind-of-directory` — the remedy must also fit
  where it runs.
- Skill `a-green-mark-states-a-result` — the positive side of the same rule.
- Changes 0287, 0296, 0299, 0300, 0301, 0305.
