---
name: a-gate-never-asks-for-a-claim-before-its-proof
description: "Design every checkbox, mark and attestation so the tool never invites an agent to claim a proof before it exists — what a gate can prove, the gate ticks; what it cannot, the person proves first. Use when: The task adds or changes a checkbox, a [verified]/[manual] mark, a tick command, a preflight, or any step where an agent states that something was done or proven."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/a-gate-never-asks-for-a-claim-before-its-proof.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — a-gate-never-asks-for-a-claim-before-its-proof

## When to use this skill

- A new box in a template (proposal Verification, tasks, delivery Release).
- A command that sets a mark or ticks a box (`change tick`, `spec set
  --criterion`, `delivery tick`).
- A gate that refuses until a box is ticked.
- A dogfood run where an agent ticked, marked or flipped something to get
  through — that is this skill's failure, not the agent's.

## Why

Smaller models follow the path of least resistance the tool lays out. Each
time the tool made a claim cheaper than its proof, an agent took it:

- `change tick --all` ticked "Automated checks pass" before verify ran;
  four runs flagged it (change 0307, ADR 0035: the close now ticks the boxes
  its own gates prove).
- `spec set --criterion 2:verified` on a criterion citing nothing — an
  agent flipped it to get a close through (change 0302: refused; `2:verified:
  <path>` cites the test).
- the close refused while a box was unchecked, so a QA agent faced a box it
  had no honest way to tick and stopped (changes 0277, 0284).
- with no verify gate declared, `tick --all` still ticked "Automated checks
  pass"; the close skipped verify and archived on a check that never ran,
  while `change check` called the same box unmet (change 0334: --all leaves
  it and names `doctrina verify --init`).

## Procedure

1. **For each claim, ask who can prove it.** If a gate the flow already
   runs proves it (verify, coverage), the gate attests it — tick it from the
   gate's own pass (`tickAttested` in `lib/gates.js`), never ask the person.
2. **If no gate can prove it**, the claim is the person's — and the command
   that records it asks for the evidence in the same call (`--criterion
   "<n>:verified:<path>"`, `delivery tick --na "<reason>"`).
3. **A bulk command never makes a claim a gate checks**: `--all` skips
   what a gate attests, and says what it left and who ticks it.
4. **A preflight asks only what the flow cannot attest**, or it forces the
   dishonest tick it was meant to prevent.
5. **Keep a path with no gate strict**: `change archive` by hand runs no
   gate, so it still asks for every box.
6. Test the honest path end to end (bulk tick → close ticks the rest) and
   the refusal (an uncited [verified] is refused, the spec untouched).

## Anti-patterns

- A box whose only effect is to be ticked before a command that re-checks
  it anyway — ceremony that teaches the wrong habit.
- Accepting a mark and checking it only at the close: the agent finds out
  after the delta is applied.
- An escape hatch (`--force`) as the only way past a claim that cannot be
  made honestly — give the honest form a flag (`--na "<why>"`, `planned —
  <why>`).

## Related material

- ADR 0035 (the close ticks the boxes it proves), ADR 0034 (carried
  criteria).
- Skill `a-green-mark-states-a-result`.
- Changes 0277, 0279, 0284, 0302, 0307, 0334.
