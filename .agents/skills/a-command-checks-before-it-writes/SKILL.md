---
name: a-command-checks-before-it-writes
description: "Make a command that changes artifacts ask every question that can refuse it before it writes anything, and say what it is about to take out, so a refusal never leaves a half-written project and a wrong target is seen before it is overwritten. Use when: The task adds or changes a command or step that writes a spec, a proposal, the index or a template — close, apply, change delta, spec set, an op verb — or a gate that runs after such a write."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/a-command-checks-before-it-writes.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — a-command-checks-before-it-writes

## When to use this skill

- A new step in `close`, or a gate moved within its sequence.
- A new op verb, or a change to how `apply` / `change delta` writes.
- A command that edits two or more files in one run.
- A field report says "it stopped halfway and I fixed it by hand", or "it
  overwrote the wrong one without a word".

## Why

The AEGIS field report put these two at the top of its list:

- **P1:** `close` applied the delta to the spec and only then stopped at
  coverage or the docs gate; the project sat half-closed and needed hand
  removals. Change 0284 moved the checkbox question before the apply;
  change 0310 (ADR 0037) moved coverage — computed on the specs as the
  delta will leave them, in memory — and the docs gate there too.
- **P5:** `replace-requirement ubiquitous 3` named its target by number, a
  miscount overwrote the OpenAPI requirement, and nothing said so until the
  next milestone. Change 0311 prints the line each replace takes out and
  warns when the new text shares almost no words with it.

## Procedure

1. List every question that can refuse the command. Each one whose answer
   does not need the write to exist (a checkbox, a docs signal, a coverage
   gap computed on a projection, ops that would not apply) is asked FIRST,
   and a refusal says "nothing was written".
2. Compute the result in memory before writing: `applyOps` on the current
   text, `projectedSpecs` for a close. Write only when it all applies — all
   ops or none.
3. Say what the write takes out, not only what it adds: the old line of a
   replace, the header value an `append-header` extends. A number or a key
   is an address; the old text is what confirms it.
4. Flag a write that looks like a swap: little in common between the old
   and the new text (`suspiciousSwaps`). Advice, not a gate — the author
   confirms.
5. What can only be known after the write (the build) must be resumable:
   rerunning the command skips what is already done (`close` does not apply
   a delta twice) and says so.
6. Test the refusal with the file left byte-identical, and the resume.

## Anti-patterns

- A gate placed after the write when its question did not need the write.
- An undo path written for the post-write failures: a second write path to
  keep correct. Ask earlier instead.
- "Applied 3 ops" with no word on what they replaced.

## Related material

- ADR 0037 (the close asks before it writes), ADR 0034, ADR 0035.
- Skill `a-message-names-its-fix-and-its-place`.
- Changes 0284, 0310, 0311.
