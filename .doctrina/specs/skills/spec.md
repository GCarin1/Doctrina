# Spec — Skills

**Capability:** skills
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Source:** `packages/doctrina-cli/src/commands/skill.js`, `packages/doctrina-cli/src/lib/skill-candidates.js`, `packages/doctrina-cli/src/lib/skill-export.js`, `.agents/skills/**`, `.claude/skills/**`, `packages/doctrina-cli/src/lib/skill-gain.js`, `packages/doctrina-cli/src/lib/skill-paths.js`
**Last updated:** 2026-07-02
**Version:** 0.10.0

## Purpose

Define how Doctrina stores and validates **on-demand procedural
memory** — specialised "how to do X" knowledge that should load
only when a specific task matches, not on every agent turn.
Complements AGENTS.md (always-loaded procedural memory) without
replacing it.

## Requirements (EARS)

### Ubiquitous

- The system shall locate skills at `.doctrina/skills/<slug>.md`
  where `<slug>` matches `[a-z][a-z0-9-]*`.
- The system shall require each skill file to carry frontmatter
  with three fields: `name`, `description`, `when`.
- The system shall cap each skill file at 200 lines (warning at
  150). Hard cap is a warning, not an error.
- The system shall require the `name:` frontmatter field to
  match the filename slug; mismatch is a warning at validate
  time.
- The system shall reference skills from `.doctrina/index.json`
  under `artifacts.skills` as an array parallel to `specs`.
- A skill's `when:` trigger shall name something a task can be matched against — a keyword, path, command, or error string — because context ranks skills by that trigger.
- The system shall fold a generated skill slug — stripping diacritics and lowercasing — before reducing it to slug characters, so that an accented or capitalised source name survives as letters rather than as hyphens.

### Event-driven

- When `doctrina skill new <name>` runs, the system shall
  scaffold `.doctrina/skills/<name>.md` from
  `templates/skill.md.template` and append an entry to the
  index.
- When `doctrina skill list` runs, the system shall print one
  line per skill containing the slug and the description from
  frontmatter; the command is strictly read-only.
- When `doctrina index rebuild` (or `doctrina validate --fix`) runs, the system shall register every skill present on disk and mirror its frontmatter `description:` into the matching index entry, never replacing a written description with one still in the scaffold's `<...>` form and moving the entry's date only when its description changes; the command never edits skill files, and the deprecated `doctrina skill sync` shall leave the same index behind.
- When `doctrina skill suggest` runs, the system shall list
  fix-shaped lessons not yet captured as skills, drawn from two
  deterministic sources — archived change proposals
  (`.doctrina/changes/archive/`) and fix-shaped commits in the
  git history — deduplicated by slug against existing skills and
  each other. With `--write` the system shall scaffold a stub per
  candidate, pre-seeded from its source, and index it; with
  `--since <ref>` it shall scan commits in `<ref>..HEAD` instead
  of the most recent window. The command surfaces candidates
  only; it never authors the lesson body (ADR 0013).
- When `doctrina validate` runs, the system shall walk
  `.doctrina/skills/` and emit a warning for any skill missing
  one or more of the required frontmatter fields, any skill
  over the 200-line cap, and any skill whose `name:` field
  does not match its filename slug.
- When `doctrina validate` runs, the system shall emit a warning for any skill whose frontmatter `description:` differs from the description recorded in `.doctrina/index.json`, pointing at `doctrina index rebuild`.
- When a skill is drafted from an error, the system shall fill its trigger from that error's own paths, identifiers and distinctive terms, and shall leave the procedure to the author.
- When the index is rebuilt — and on `upgrade --write` and `adapter add` — the system shall export each skill as a SKILL.md folder where the agents discover skills, `.agents/skills/` and, with the claude adapter installed, `.claude/skills/`, carrying its trigger in the exported description, marking each export as generated, removing an export whose skill is gone and never touching a folder it did not generate; under `--check` a stale export shall be a note, not a failure.
- When `doctrina eval --skill <name>` runs with an agent command, the system shall run the skill's outcome cases from .doctrina/evals/skills/<name>.json with the skill installed where the agent reads skills and without it, compare the pass rate and the tokens the agent reports, and keep the verdict — gain for a higher pass rate, or the same with 10% fewer tokens — beside the cases; `doctrina skill list` shall mark each skill gain, no gain or not measured, and `doctrina doctor` shall name the skills measured with no gain.
- When a task card's Files line names a file that a skill's paths frontmatter matches, the card shall carry that skill, whole while the card budget has room and as one pointer line with its file when it does not.
- When a preset is laid over a project, the project's config shall record the preset's name, version and origin.
- When the preset at the recorded origin carries a newer version than the one recorded, doctrina doctor shall warn and name doctrina upgrade --preset <origin> --write.

### State-driven

- While a skill is present on disk but absent from the index,
  the system shall emit the existing orphan-detection warning
  at validate time.

### Unwanted-behavior (must-not)

- The system shall not auto-generate skill content from LLM
  output. Skills are authored by humans, like specs and ADRs.
- The system shall not load every skill into agent context by
  default. The agent reads frontmatter descriptions and loads
  the full body on demand; the framework neither enforces nor
  prevents that behaviour, but the design assumes it.
- Skills shall not duplicate spec content. Specs describe what
  the system does (semantic); skills describe how to perform a
  task well (procedural).
- The system shall not treat a `when:` trigger still in the scaffold's `<...>` form as detectable, and `skill sync` shall say the skill is still the scaffold rather than report it up to date.

### Optional

- Where an agent runtime exposes a native skills loading API
  (e.g. Claude Code's Skills feature), the user may point the
  runtime at `.doctrina/skills/` so skills are discovered
  through the native pathway.

## Acceptance criteria

A `.doctrina/skills/` directory is spec-compliant when:

1. Every `*.md` file under it carries the three required
   frontmatter fields — enforced by the skills walk in
   `packages/doctrina-cli/src/commands/validate.js` against the live
   skills (e.g. `.doctrina/skills/add-cli-command.md`).
2. No file exceeds 200 lines — enforced by
   `packages/doctrina-cli/src/commands/validate.js`.
3. Each file's `name:` field matches its filename slug — enforced by
   `packages/doctrina-cli/src/commands/validate.js`.
4. Every skill present on disk is referenced in
   `.doctrina/index.json` under `artifacts.skills`.
5. Each indexed description matches the skill's frontmatter
   `description:` — `doctrina index rebuild` restores this
   (`packages/doctrina-cli/src/commands/skill.js`), and drift warns in
   `packages/doctrina-cli/src/commands/validate.js`.
6. [verified] A trigger drafted from an error satisfies validate's detectable-trigger check — verified by `packages/doctrina-cli/test/orchestration.test.js`.
7. [verified] Skills matching a `--for` query are ranked above the rest and marked — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
8. [verified] A scaffolded skill's `when:` is not a detectable trigger and `skill sync` names it as scaffold; once filled, sync indexes it — verified by `packages/doctrina-cli/test/a-scaffold-is-not-an-artifact.test.js`.
9. [verified] A generated slug folds accents and capitals instead of deleting them, and matches the `[a-z][a-z0-9-]*` shape this spec requires of a skill filename — verified by `packages/doctrina-cli/test/o-acento-nao-e-ruido.test.js`.
10. [verified] From the same tree, `skill sync` and `index rebuild` leave the same skill entries — an edited description mirrored, a written description kept over a reverted placeholder, a hand-written skill registered — and `skill sync` warns on stderr naming the rebuild — verified by `packages/doctrina-cli/test/o-rebuild-faz-o-que-o-sync-fazia.test.js`.
11. [verified] A skill exports with its `when:` in the description and without carriage returns; `index rebuild --check` notes the stale export and writes nothing; the rebuild writes `.agents/skills/`, `adapter add claude` adds `.claude/skills/`, and removing the skill removes its export while a user's own folder stays — verified by `packages/doctrina-cli/test/as-skills-aparecem-para-o-agente.test.js`.
12. [verified] `skill --help` describes `skill new --force` — verified by `packages/doctrina-cli/test/o-help-lista-todo-subcomando.test.js`.
13. [verified] The verdict counts a higher pass rate, or 10% fewer tokens at the same rate, as a gain and reads tokens from JSON usage lines; a skill without cases is refused; a fake agent that needs the skill gives a gain with its tokens and one that ignores it no gain; skill list marks both and doctor names the one with no gain — verified by `packages/doctrina-cli/test/a-skill-prova-o-ganho.test.js`
14. a matching skill is carried whole or as a pointer by budget, verified by `packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js`
15. the preset's version and origin are recorded and doctor names a newer version, verified by `packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js`

## Out of scope for this spec

- Per-agent loading semantics beyond the AGENTS.md read-order
  mention. Each agent runtime decides how to honour the
  on-demand contract.
- Skill marketplaces, remote skill loading, cross-project skill
  sharing — covered indirectly by the conventions-repo pattern
  in `context-engineering.md`.
- Automatic authoring of skill content. `doctrina skill suggest`
  deterministically *surfaces* fix-shaped candidates (and `--write`
  scaffolds an empty, pre-seeded stub), but the lesson itself is
  written by a human, never generated or predicted (ADR 0013).
