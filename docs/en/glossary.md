# Glossary

Short definitions of the terms Doctrina uses. Sources are linked
where they are non-obvious.

## Adapter

A thin pointer file installed by `doctrina init --agent <name>` that
routes an agent which prefers a different filename (such as Claude
Code's `CLAUDE.md` or Cursor's `.cursor/rules/*.mdc`) to the
canonical `AGENTS.md`. Adapters carry no rules of their own and are
capped at 30 lines.

## ADR — Architecture Decision Record

A short document (one to two pages) that records a single
architecturally significant decision: title, status, context,
decision, alternatives, consequences. Doctrina uses the
[Nygard format](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
and the [MADR](https://adr.github.io/madr/) extensions for
explicit alternatives. Once `Status: accepted`, an ADR is immutable
except for its `Status:` and `Superseded by:` headers.

## AGENTS.md

An open standard for the operational source-of-truth file at a
project root. Introduced by OpenAI in August 2025, donated to the
Linux Foundation's Agentic AI Foundation in December 2025. Adopted by
Codex, Cursor, Claude Code (via `CLAUDE.md` import), Copilot, Devin,
Gemini CLI, and 60,000+ open-source projects. Doctrina builds on
this standard rather than inventing its own (ADR 0001).

## Apply

The action of merging a change's spec deltas into the affected
specs. ADDED deltas write a new spec file. REMOVED deltas delete a
spec file. MODIFIED deltas are applied mechanically from their `ops`
block, all ops or none (ADR 0007); one without an `ops` block prints a
manual-merge pointer.

## Archive

The act of moving an applied change folder from
`.doctrina/changes/<id>/` to
`.doctrina/changes/archive/YYYY-MM-DD-<id>/`. Archived changes
become episodic memory and leave the agent's default read path.

## Brownfield

A project where Doctrina is introduced into an existing codebase
with running tests, real users, and incumbent conventions. Contrast
with greenfield. OpenSpec calls itself "brownfield-first"; Doctrina
inherits that posture.

## Capability

The unit of truth in a Doctrina spec set. A capability is a coherent
slice of system behaviour ("billing", "authentication", "search") and
has exactly one `spec.md` at any time. The capability slug must match
`[a-z][a-z0-9-]*`.

## Change

A unit of work. Lives in `.doctrina/changes/<id>/` while active and
in `.doctrina/changes/archive/YYYY-MM-DD-<id>/` after it is applied.
Contains `proposal.md`, `tasks.md`, `design.md`, and zero or more
spec deltas under `specs/<capability>/delta.md`.

## CLAUDE.md

The file Claude Code reads automatically when it starts in a
project. Doctrina's Claude adapter is a thin `CLAUDE.md` that
`@`-imports `AGENTS.md`.

## Delivery

One item of work that crosses repositories — a story, a screen, a fix —
kept in the workspace's `deliveries/`. Each routed repository carries one
change for it; its state is read from those changes. See
[end-to-end-flow.md](end-to-end-flow.md).

## Delta

A spec change packaged inside a change folder. Carries an
`Operation:` header (`ADDED`, `MODIFIED`, or `REMOVED`) and a target
spec path. `doctrina change apply` (and `doctrina close`) applies all
three automatically — a MODIFIED delta through its `ops` block; only one
written without an `ops` block needs a human merge.

## Dogfooding

Using a tool to build the tool. Doctrina's own repository is built
using Doctrina from commit 1 — every commit reflects a real exercise
of the workflow.

## EARS — Easy Approach to Requirements Syntax

A small grammar for writing requirements in five forms:
ubiquitous (`the system shall...`), event-driven (`when X, the system
shall...`), state-driven (`while X, the system shall...`),
unwanted-behaviour (`the system shall not...`), and optional
(`where X, the system may...`). Doctrina spec templates use EARS
section headings. `doctrina validate` reads the Portuguese forms too —
`o sistema deve…`, `quando X, o sistema deve…`, `enquanto X…`,
`o sistema não deve…`, `onde X, o sistema pode…` — and words its
warnings in the project's `language` (or the spec's own, when unset).

## Executor

A subagent that implements one task card in one repository, verifies it,
ticks it and reports back. It never opens, closes or archives a change.

## Greenfield

A project built from scratch with Doctrina from day one. Contrast
with brownfield. Most SDD frameworks shine in greenfield and
struggle in brownfield; Doctrina aims for both.

## Guard

The pre-call hook the workspace installs in the agent: every MCP call is
answered allow, deny or ask from the access the workspace declares for
that tool — read-only unless declared otherwise.

## Index

`.doctrina/index.json`. The single JSON file that catalogues every
artifact (specs, decisions, open changes, archived changes) with id,
path, status, version, and dates. Read by `doctrina validate`.

## MADR

A modern ADR template that extends Nygard's original with explicit
alternatives. Doctrina's `decision.md.template` is MADR-adjacent.

## Materialise

Used in this codebase to mean "write a delta body to its target
spec path during apply." A materialised spec is the active truth
produced by an ADDED delta.

## Memory (episodic, semantic, procedural)

The agent-memory literature
([CoALA](https://arxiv.org/abs/2309.02427) and follow-up work from
Princeton) splits durable knowledge into three types:

- **Episodic memory** — the log of what happened. In Doctrina, the
  archived change folders under `.doctrina/changes/archive/` are
  episodic.
- **Semantic memory** — what is true now. In Doctrina, the
  capability specs under `.doctrina/specs/` are semantic, and the
  accepted ADRs under `.doctrina/decisions/` are semantic decisions.
- **Procedural memory** — how to act. In Doctrina, `AGENTS.md` and
  the per-agent adapters are procedural.

What distinguishes "remembering" from "learning" is the
consolidation step: repeated episodic experiences are promoted to
semantic memory (a recurrent gotcha becomes a spec requirement, a
recurrent design choice becomes an ADR). Without that consolidation
discipline, episodic memory just accumulates. This is the failure
mode ADR 0003 cites when it defers a `memory/` folder.

## Orchestrator

The component that coordinates the workflow phases. Doctrina's
reference orchestrator is one planner (ADR 0030, superseding ADR
0004): it reads, routes, writes task cards and closes; executors
implement one card at a time; one writer per repository. Read-only
subagents may fan out freely. See [multi-agent.md](multi-agent.md) for the operating
model.

## Planner

The agent session opened on the workspace. It reads the work, routes it,
writes the changes and task cards, delegates, reviews and closes.

## Propose

The act of opening a change with `doctrina change new`. The change
starts at `Status: proposed`. A proposal becomes `applied` only when
`doctrina change apply` finishes without errors and without a MODIFIED
delta left to merge by hand.

## Shadow project

A repository that cannot carry `.doctrina/`. Its artifacts live in the
workspace and are linked into it, hidden from its git by
`.git/info/exclude`.

## Skill

`.doctrina/skills/<slug>.md`. On-demand procedural memory: a
short, specialised "how to do X well" file an agent loads only
when a specific task matches. Frontmatter carries `name`,
`description`, and `when` fields so agents can decide cheaply
whether to load the full body. Complements `AGENTS.md`
(procedural-always) without replacing it. See
[skills.md](skills.md) for design and per-agent loading
semantics.

## Spec

`.doctrina/specs/<capability>/spec.md`. The canonical description
of how a capability works today. Uses EARS for requirements. Updated
by applying deltas, never edited freehand outside the change
workflow.

## Spec-driven development (SDD)

A development discipline in which specifications are the source of
truth and code is a generated or verified secondary artifact.
Surveyed in detail by Spec Kit, OpenSpec, Kiro, BMAD, SpecWeave,
and other frameworks. Doctrina is one synthesis of the lessons
from that body of work.

## Supersede

The act of replacing an accepted ADR with a new ADR. The old ADR
keeps its body and gets `superseded by NNNN` in its `Status:`
header. The new ADR carries `Supersedes: <old>`. The two are linked
bidirectionally.

## Task card

One task of a change, printed by `doctrina change card` with everything an
executor needs to do it alone: the task and its `Files:`, `Requirement:`
and `Verify:` lines, the change's Why, the delivery's story, what the
change's delta does to the spec, the spec cut to the task and the
decisions that bind it.

## Validate

`doctrina validate`. Runs schema and structural checks against the
`.doctrina/` tree. Exits 0 on no errors. Intended for pre-commit
hooks.

## Workspace

A private git repository that registers the repositories the work touches,
what each one is and what it depends on, the tools the work uses, and the
artifacts of every shadow project. See [workspace.md](workspace.md).
