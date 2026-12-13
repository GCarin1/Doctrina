# Change 0374-skill-paths-preset-version — Skills by path on the card; preset version and origin

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product
- **Affects specs:** skills

<!--
Optional, and usually absent. The closing docs gate reads COMMAND and FLAG
names out of the prose below and asks for documentation when it finds any.
It cannot tell a change from a mention: explaining an effect, or writing a
Scope boundaries line about what this deliberately does NOT touch, names
things just as loudly as changing them would.

When that happens, say so on the record instead of forcing the close:

- **Documented surface:** n/a — names two commands to explain an effect; alters neither

`none` reads the same as `n/a`, and a BARE one silences nothing — the
reason is the declaration.
-->

## Why

Plan item 5.3. A skill an agent has to remember to load is a skill it forgets: the card is what an executor reads, so the skill for the files it touches belongs there, inside the budget the card already answers to. And a company's preset changes after a project is laid from it; with no version recorded, nothing tells the project its house moved on.

## What

- A skill declares paths: in its frontmatter and the task card whose Files touch them carries it, whole while the card budget has room and as a pointer line when not. A preset's preset.json takes a version; the project records name, version and origin, and doctor warns when the origin holds a newer version.

## Scope boundaries

- lib/skill-paths.js and the card's skills section; preset version, origin and freshness with the doctor row; paths: on two of this repository's skills; docs EN/PT (skills, templates) and CHANGELOG.

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each criterion this change writes cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] in a spec that declares `Implementation: planned — <why>` (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/skills/delta.md=56e73d27,04a1b296,8b8e9a22,da8aa5ea,a35917a1,bdbb981d,d90b5a5b -->
