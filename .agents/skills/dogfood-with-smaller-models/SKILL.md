---
name: dogfood-with-smaller-models
description: "Run Doctrina as a first-time user with smaller models (Haiku, Sonnet) in isolated projects — QA reference, code, multi-agent workspace — and turn their friction logs into changes and a release, round after round. Use when: Before a release, after a field review, or when the task is to find out whether Doctrina is usable by an agent that has never seen it — especially a smaller model."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/dogfood-with-smaller-models.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — dogfood-with-smaller-models

## When to use this skill

- A person reports that Doctrina is hard to use, or a review lists
  difficulties: check whether a model that has never seen it hits them too.
- Before a release that changed a playbook, a template, a gate or a
  message an agent reads.
- The person asks for the test → fix → release loop "until nothing
  relevant is left open".

## Why smaller models

A large model works around a gap and hides it: in the first round Sonnet
invented a verify check to close a change in a repository with no code;
Haiku refused to fake the proof and stopped — and that stop was the real
defect (change 0277). The smaller model is the honest probe. Run both and
compare: a difficulty both hit is the framework's; one only Haiku hits is
usually a message or a playbook that assumes too much.

## Procedure

1. **Lay out isolated projects** with this checkout's CLI on PATH:
   `sh scripts/dogfood/setup.sh "<scratchpad>/dogfood" "haiku sonnet" "qa code workspace"`.
   Each `<model>-<scenario>` has its own `proj/` and `DOCTRINA_HOME`;
   `bin/doctrina` runs `packages/doctrina-cli/src/index.js`.
2. **Write each prompt** from `scripts/dogfood/prompt.md`: replace `{{OUT}}`
   (the out dir), `{{RUN}}` (`haiku-qa`, …) and `{{TASK}}` with the TEXT of
   the scenario file in `scripts/dogfood/scenarios/` — not its path, which
   the agent is not allowed to read. The prompt forbids reading
   Doctrina's source and docs, and forbids `--force` unless the CLI says
   so — the test is what a user meets.
3. **Launch one background agent per run**, `model: haiku` or `sonnet`,
   all at once, told to use only Bash/Read/Write/Edit (one called a
   session-management tool by mistake in round 4). Six runs can exhaust a
   usage window; an agent stopped by a rate limit resumes from its
   transcript with a message once the window resets — do not start a new one. Do your own pass meanwhile: read the playbooks and the
   files `init`/`spec new`/`verify --init` write as a newcomer would. The
   template that cited `path/to/test` was found this way (change 0278).
4. **Synthesize** when every report is in: one list, deduplicated, each
   item tagged with who hit it (H, S, you), severity first. Check each
   claim against the code before you act on it — a model may miss a
   feature that exists (`replace-criterion` was there, but not in `--help`):
   that is a discoverability defect, not a missing feature.
5. **Act**: one Doctrina change per item (`doctrina work`, close it), the
   blockers first. Then a release (skill `cut-a-release`).
6. **Capture the lessons that repeat**: `doctrina skill suggest` lists the
   fix-shaped commits and archived changes no skill covers yet — one per
   commit, so read them as a set. A lesson three changes in a row taught
   (a message that names its place, a gate that scopes to the change) is a
   skill: `doctrina skill new <name>`, filled from those changes, never one
   skill per commit. The next round's agents of this repository load it.
7. **Repeat** with the released code — the same scenarios plus a new one
   for each area touched. Stop when a round finds nothing above "low", and
   say so with the round's reports as the evidence.

## The workspace scenario

It checks the multi-agent path the person asked about: does the
orchestrator get an entry point that says each repository's state and what
each executor should do; does each repository get its `.doctrina/`; are the
documents registered and visible from the workspace. The answers feed the
parked change `0276-workspace-evolution` (the next minor), not a patch.

## Anti-patterns

- Telling the agents how Doctrina works: the test is the first contact.
- Counting a run as a success because it finished — read how: a gate
  satisfied with an invented check is a defect.
- Fixing only what the bigger model reported.
- Ending the loop with a "probably fine": the stop condition is a round
  whose reports have nothing relevant left.
