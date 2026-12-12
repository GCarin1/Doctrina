# Adapters

Doctrina is AGENTS.md-native. Adapters are thin pointer files that
let agents which expect a different filename (Claude Code, Cursor)
find the canonical `AGENTS.md` automatically. Adapters never duplicate
the content of `AGENTS.md`; they reference it.

## Why thin adapters

ADR 0001 makes AGENTS.md the single source of truth. Per-agent files
exist only because agents that preload a specific path
(`CLAUDE.md`, `.cursor/rules/*.mdc`). The adapter is the smallest
possible bridge between that preload and `AGENTS.md`.

Three properties every adapter file in this project has:

- Under 30 lines (`doctrina validate` enforces this).
- One job: route the agent to `AGENTS.md`.
- No rules of its own. If a rule belongs anywhere, it belongs in
  `AGENTS.md` and is read once.

## Claude Code

`doctrina init --agent claude` writes `CLAUDE.md` at the project root:

```
# CLAUDE.md — <project>

This project uses the open AGENTS.md standard as the single source of
truth for agent-readable rules. The canonical file is at the
repository root; this CLAUDE.md is a thin pointer so Claude Code's
auto-loading picks it up.

@AGENTS.md

The Doctrina framework artifacts (specs, decisions, changes) live
under .doctrina/. Read order is documented in AGENTS.md.
```

The `@AGENTS.md` line uses Claude Code's `@file` import directive.
Claude Code reads `CLAUDE.md` automatically when it starts in a
project and follows the import. From Claude's perspective, the
canonical context is `AGENTS.md`.

### Native slash commands

The `claude` adapter also installs `.claude/commands/doctrina-*.md`,
surfacing the core workflow as native Claude Code slash commands so the
agent does not have to know to shell out to the CLI:

| Command | Runs |
|---------|------|
| `/doctrina-onboard` | `doctrina onboard`: the whole cycle once, guided, stopping at each ASK |
| `/doctrina-work <prompt>` | `doctrina work` + drives the change through the gates |
| `/doctrina-next` | `doctrina next` / `doctrina status` and acts on the top item |
| `/doctrina-context [cap]` | `doctrina context --concat` (the read pack) |
| `/doctrina-status` | `doctrina status` health dashboard |
| `/doctrina-why <cap>` | `doctrina why` provenance chain |

Each is a thin prompt that calls the CLI and relays its output — the CLI
stays the single source of truth.

## OpenAI Codex CLI

`doctrina init --agent codex` installs **nothing**. The OpenAI Codex
CLI is one of the reference implementations of the AGENTS.md spec
and reads `AGENTS.md` natively. An adapter file would only add
drift surface.

The `adapters/codex/` directory exists in the templates inventory so
the structure is symmetric across supported agents, and so future
Codex-specific affordances (custom subagent definitions, for example)
have an obvious home.

## Cursor

`doctrina init --agent cursor` writes
`.cursor/rules/00-doctrina.mdc`:

```
---
description: Doctrina — the change cycle, every turn; the full rules are in AGENTS.md
alwaysApply: true
---

# Doctrina

The canonical rules and command surface are in `../../AGENTS.md` — read it
first. The change cycle applies to every request, whether or not it names
Doctrina:

- A request that changes behaviour is a change, opened BEFORE code is
  edited: `doctrina work "<request>"`. One change per activity asked for.
- An edit that changes nothing a spec says (a typo, a comment, a fix
  restoring what it states) needs none: edit, `doctrina verify`, commit.
- The first sentence to the human names the change id.
- Read with `doctrina context <cap> --for "<task>" --concat`; `doctrina
  prime` is the project's state, not the spec.
- Project skills are in `.agents/skills/` (generated from `.doctrina/skills/`).
- Finish with `doctrina close <id>` and repeat the archive path it prints.

Do not add rules here: this file carries only the cycle, because Cursor's
per-prompt hook cannot; everything else belongs in AGENTS.md.
```

The `alwaysApply: true` frontmatter means Cursor includes this rule on
every request. It used to be only a pointer to AGENTS.md; a field review
found that, without the framework's name in the request, the request for
code won. The rule now carries the change cycle itself — Cursor's
per-prompt hook cannot add context, so the always-applied rule is the one
place that reaches every turn — and everything else stays in AGENTS.md.
The adapter also merges a `sessionStart` hook into `.cursor/hooks.json`
(`doctrina prime --hook cursor`, run as Doctrina is installed — see `doctrina doctor`), and
`doctrina index rebuild` exports the project's skills to `.agents/skills/`, which Cursor lists on its own.

Cursor has four rule modes — Always Apply, Auto-Attached (globs),
Agent-Requested (description) and Manual (`@name`). Doctrina uses only
Always Apply, because the cycle must reach every request; the other three
serve project rules layered on top — see
[context-engineering.md](context-engineering.md).

### Skills for the core loop

The `cursor` adapter also installs `.cursor/skills/doctrina-*/SKILL.md`: the
core loop (`/doctrina-work`, `-next`, `-context`, `-status`, `-why`, `-onboard`) as skills
that invoke the CLI, with `disable-model-invocation: true` (they run when
invoked with `/`) — Cursor's documentation describes skills, not
`.cursor/commands/`. `doctrina upgrade --write` (or `adapter add cursor`)
writes the skills into an older project and removes each untouched
`.cursor/commands/doctrina-*.md` (an edited one is kept and named); in a
shadow, they go to the shadow and are linked into the repository.

## Nested AGENTS.md (one root, multiple subsystems)

AGENTS.md tools honour a hierarchy: when an agent edits a file, the
**nearest** `AGENTS.md` (the one closest to that file in the
directory tree) takes precedence over any AGENTS.md further up. For
reference, OpenAI's main repository carries 88 nested `AGENTS.md`
files. The pattern scales.

Doctrina supports this directly. The root `AGENTS.md` carries the
global rules; a subsystem can drop its own `AGENTS.md` with
path-scoped overrides. Use cases:

- A subsystem that uses a different language than the rest of the
  repo and needs different test/lint commands.
- A legacy area that should be touched with extra caution ("do not
  refactor without an ADR").
- A high-blast-radius area (auth, billing, migrations) that needs
  tighter "done" criteria than the rest.

Keep each nested file under the same 150-line soft cap; the
hierarchy is for scoping, not for total content. The CLI does not
yet generate nested files for you (`doctrina init` writes the root
only); create them by hand and validate normally.

## Additional adapters (v0.1)

Five more agents ship adapters in v0.1, all following the same
thin-pointer pattern:

| Agent | File installed | Detection |
|-------|----------------|-----------|
| `copilot` | `.github/copilot-instructions.md` | GitHub Copilot's repository-level custom instructions |
| `gemini` | `GEMINI.md` at project root | Gemini CLI native |
| `aider` | `CONVENTIONS.md` at project root | Read-only context once wired: `aider --read CONVENTIONS.md`, or `read:` in `.aider.conf.yml` |
| `windsurf` | `.windsurfrules` at project root | Windsurf rules file convention |
| `continue` | `.continue/rules/00-doctrina.md` | Continue.dev rules directory |

Each is under 30 lines and only routes the agent at `AGENTS.md`.
`doctrina init --agent <name>` accepts any of the 13 agent
slugs (`claude`, `codex`, `cursor`, `copilot`, `gemini`, `aider`,
`windsurf`, `continue`, `amp`, `devin`, `factory`, `jules`, `kiro`) or
`all` to install every adapter. The last five, like `codex`, are
AGENTS.md-native and install no file (see the next section).

For local LLMs (LLaMA, Mistral, Qwen, DeepSeek) and
non-Anthropic cloud endpoints, see
[local-llms.md](local-llms.md) for setup recipes that wire the
chosen runtime through Doctrina to your preferred model.

## AGENTS.md-native runtimes (no adapter file)

Four additional agents read `AGENTS.md` natively per the Linux
Foundation announcement of December 2025. `doctrina init --agent
<name>` for any of these installs no file (same posture as
`codex`); the directory under `templates/adapters/` exists so
the inventory stays symmetric and future per-agent affordances
have an obvious home.

| Agent slug | Tool |
|------------|------|
| `codex` | OpenAI Codex CLI |
| `amp` | Sourcegraph Amp |
| `devin` | Cognition Devin |
| `factory` | Factory AI |
| `jules` | Google Jules |
| `kiro` | Kiro (IDE and CLI) |

For these five, AGENTS.md alone is sufficient. The Doctrina
adapter directory only exists to mark the support contract
explicitly.

## Adding an adapter to an existing project

Use `doctrina adapter add <name>`. It is additive: it writes that
adapter's own files and never touches `AGENTS.md` or
`.doctrina/product.md` (ADR 0016).

```
doctrina adapter list          # installed / available / native
doctrina adapter add gemini
doctrina adapter remove gemini
```

`doctrina init --agent <name>` installs an adapter while **scaffolding a
new project**. On a project that already exists, reach for `adapter add`
— `init --force` re-scaffolds, and it now refuses when `AGENTS.md` or
`product.md` carries content you wrote.

## Installing more than one

```
doctrina init --agent all      # while scaffolding a new project
doctrina adapter add claude    # on a project that already exists
```

Installs every adapter in one pass. There is no conflict: each agent
reads its own file and they all end up pointing at the same
`AGENTS.md`.

## Adding a new agent

When a new coding agent becomes relevant (Copilot custom instructions,
Gemini CLI, Windsurf, etc.), the addition is:

1. Add a directory `.doctrina/templates/adapters/<agent>/` containing
   the smallest possible pointer file for that agent. Keep it under
   30 lines and use only canonical tokens (`{{AGENTS_MD_PATH}}` is
   usually all you need).
2. Add `<agent>` to the `SUPPORTED_AGENTS` array in
   `packages/doctrina-cli/src/commands/init.js`.
3. Add a row to the supported-adapters table in the `templates` spec
   and to this doc.
4. Open the change with `doctrina change new` and follow the normal
   workflow.

No core code changes are required because the adapter machinery
walks the directory generically.
