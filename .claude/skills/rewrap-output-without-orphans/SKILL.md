---
name: rewrap-output-without-orphans
description: "Show text a command already wrapped in a narrower column without leaving one- and two-word lines, losing its indent, or flattening its lists. Use when: The task changes how the console (or any view) wraps output it did not write — command output, playbooks, help, an agent's answer — or adds a two-column list to the console."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/rewrap-output-without-orphans.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — rewrap-output-without-orphans

## When to use this skill

- Code in `lib/console-view.js` wraps a line that came from a command or
  an agent.
- A new console message is a list or a term/description table (like
  `/help`, `/agent`).
- A playbook, template or help text is rewrapped in the CLI source.

## The failure this prevents

The CLI's texts are hard-wrapped near 72 columns. Below a 110-column
terminal the conversation is narrower, and wrapping each line on its own
left a fragment after every one — "keeps every" / "tool blind to the
link." — so every playbook read as debris (change 0264). The wrapper also
dropped each line's leading spaces, flattening indented commands and
lists, and continued a wrapped description at the margin instead of under
its column.

## Procedure

1. Wrap a run of output lines as a block: `reflow(lines, width)` first
   (joins a line too long for the width with the next one when that one
   continues the same prose — same indent or a list item's hanging indent,
   no marker, table, box or symbol, the line before not ending in `:`),
   then wrap each result.
2. Keep each line's own indent and continue it under its text:
   `indented(text, width)` / `hangOf(text, width)` give the first and the
   continuation leads.
3. Write console lists as `term` + two or more spaces + description: the
   continuation then lines up at the description's column by itself.
4. Check at the widths where it breaks: 100, 90, 70 columns. The audit
   (`python3 scripts/console-audit.py`) flags one- or two-word lines
   inside a paragraph; `reflow`'s test lists what must stay as written (a
   break that fits, a list, a table, a lead-in).

## Anti-patterns

- `for (const line of output) wrap(line)` — each line alone.
- Joining every line into one paragraph: tables, lists and commands lose
  their shape. Only a line that will wrap anyway takes the next one in.
- Shortening the CLI's own texts to fit the console: agents and a plain
  terminal read the same text at its own width; fix the wrapper.
