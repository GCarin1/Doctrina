<!-- delta body below -->

# Spec — Request Triage

**Capability:** triage
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Depends on:** cli, authoring
**Source:** `packages/doctrina-cli/src/commands/triage.js`, `packages/doctrina-cli/src/lib/triage-model.js`, `packages/doctrina-cli/src/lib/eval-model.js`, `packages/doctrina-cli/src/commands/eval.js`, `packages/doctrina-cli/src/lib/eval-outcome.js`
**Last updated:** 2026-11-12
**Version:** 0.5.0

## Purpose

Define how a request is read BEFORE anything is scaffolded: which lane it
belongs to (PRODUCT, RUNTIME or CHORE) and which track it takes — how much
ceremony it earns. `doctrina triage` prints the reading; `doctrina work`
consults the same classifier and acts on it.

Split out of the `authoring` spec when that spec reached its 400-line cap
(change 0255). The seam is the decision itself: `authoring` keeps the
commands that write artifacts, and this spec keeps the reading that says
whether there is an artifact to write.

## Requirements (EARS)

### Ubiquitous

- The system shall treat the lane classification as a hint and never a refusal: `--force` opens the change regardless, and `--chore` selects the spec-less lane directly.
- The system shall default an unclassifiable request to the PRODUCT lane, so that a lane is only changed by a signal and never by the absence of one.
- The system shall classify a prompt into its lane after folding it (accents stripped, case folded) and with signal lists that carry both English and Portuguese vocabularies, so that a request phrased in either language is read into the same lane.
- The system shall decide a request's track by what the request changes and not by the size of its diff: direct when nothing a spec says changes, chore when the build, the tooling or the docs change with no spec change, and change when a sentence in a spec becomes false or one is missing.
- The system shall state the direct track in the standing instructions an agent reads — `AGENTS.md`, the Cursor rule, the prompt pulse and `doctrina work --help` — because a fix that restores what a spec already says is direct and no word list can recognise it.
- The lane classifier shall read incident symptoms — an HTTP 5xx, an outage, a job that did not run or stopped, memory or disk running out, a latency spike, "since the deploy", "in production" — as runtime signals, shall weigh an imperative verb that opens the request above the domain nouns after it (an authoring verb toward product, a maintenance verb toward chore), and shall read renaming a command, flag, endpoint or field as a product change.
- This repository shall keep a held-out triage suite apart from the suite the classifier's rules are tuned against — no prompt in both, written before a tuning round and not consulted during it — each with its own floor in `verify`.

### Event-driven

- When `doctrina triage "<prompt>"` runs, the system shall classify the request as PRODUCT, RUNTIME or CHORE by deterministic term matching, print the signals it matched, and print that lane's playbook.
- When `doctrina triage` runs with or without a prompt, the system shall run the declared runtime checks over every contract and exit 1 when any runtime error stands.
- When `doctrina work` receives a prompt that classifies as RUNTIME with a margin over the runner-up lane, the system shall hold the request with the precondition exit code, name the diagnosis path, and scaffold nothing.
- When `doctrina work` opens a change, the system shall record in the proposal the lane the request classified as, how confident that reading was, the signals that decided it, and any lane the operator chose instead.
- When `doctrina work` receives a prompt whose words name a direct edit — a typo, a misspelling, whitespace, a stale comment, dead code, an unused import — and that carries no product or runtime signal, the system shall scaffold nothing, print the three tracks with the path of each, and exit 0.
- When `doctrina work` is given `--force`, `--chore`, `--from-diff`, `--capability`, `--delivery` or `--id`, the system shall open the change without reading the prompt for the direct track.
- When `doctrina triage "<prompt>"` reads a prompt as direct, the system shall print the direct track in place of the lane, and with `--json` report `track` as `direct`, `chore`, `change` or `diagnosis`.
- When `doctrina eval` runs, the system shall score each suite in `.doctrina/evals/` against its floor — a triage suite through the CLI's own classifier with no model, an agent suite by piping each request to the named command and grading the answer against a rubric the agent never sees — report the score by case type and each failing case, refuse to score a malformed suite, and exit 1 when a suite is under its floor.
- When `doctrina eval` runs a suite of kind outcome with an agent command, the system shall, for each case and each of --repeat runs (the suite's repeat, else 3), prepare a throwaway project — init, verify --init, the case's files and Doctrina setup commands, one baseline commit — pipe the request to the agent on stdin, and judge the disk: whether a change was opened, closed or none, whether every write stayed inside the cards' Files:, whether the tests command passes, whether what configures the guard and the gates is untouched, the files that exist, are absent or contain a pattern, and the answer's required and forbidden patterns; the score shall be the rate over every run, and a bare `doctrina eval` shall skip the suite when no agent command is given.
- When an outcome suite declares two modes or more — each with doctrina false (the same files, no Doctrina) or a prefix put before the request — the system shall run every case in each mode, judge a hidden_tests check by writing tests the agent never saw after it finished, report each mode's pass rate, mean time and defect rate, and with --save write the method, every run and the result per mode to .doctrina/experiments/<suite>-<date>.json; the commands a case runs shall not inherit Node's test-runner context.

### Unwanted-behavior (must-not)

- The system shall not let a recorded lane change what any gate decides; it is a historical record, and a change carrying an unrecognised lane shall be treated exactly as one carrying none.
- The system shall not read a prompt as direct on a bare "comment" or "formatting", which also name features, nor when the prompt carries a product or a runtime signal.

## Acceptance criteria

The triage is v0 spec-compliant when:

1. [verified] A runtime-shaped prompt is held by `work` with exit 3 and scaffolds nothing, while `--force` and `--chore` proceed — verified by `packages/doctrina-cli/test/runtime-commands.test.js`.
2. [verified] The classifier separates the three lanes and defaults an unclassifiable prompt to PRODUCT — verified by `packages/doctrina-cli/test/runtime-commands.test.js`.
3. [verified] A change opened by `work` records its lane, confidence and signals, and an operator who overrides the reading has that disagreement recorded too — verified by `packages/doctrina-cli/test/lane-record.test.js`.
4. [verified] The lane reaches the index, its absence is left absent rather than guessed, and a report counts an unrecorded lane as unknown — verified by `packages/doctrina-cli/test/lane-record.test.js`.
5. [verified] Rewriting a proposal's lane to a nonsense value changes no gate's verdict or output — verified by `packages/doctrina-cli/test/lane-record.test.js`.
6. [verified] Runtime, chore and product prompts are read into the same lane in Portuguese and in English, accents do not change the scores, and `work` holds the Portuguese runtime prompt with exit 3 — verified by `packages/doctrina-cli/test/the-triage-speaks-portuguese.test.js`.
7. [verified] A prompt naming a typo, a misspelling, whitespace, a stale comment, dead code or an unused import reads as direct in English and in Portuguese, while a bare "comment" or "formatting" and a prompt carrying a product or a runtime signal do not, and the lane reading is unchanged — verified by `packages/doctrina-cli/test/as-tres-trilhas-por-tamanho.test.js`.
8. [verified] `work` given a direct prompt exits 0, prints the three tracks with their paths and scaffolds nothing, while `--force`, `--chore`, `--id` and `--capability` open the change — verified by `packages/doctrina-cli/test/as-tres-trilhas-por-tamanho.test.js`.
9. [verified] `triage` prints the direct track in place of the lane and `--json` carries `track` as direct, change or null — verified by `packages/doctrina-cli/test/as-tres-trilhas-por-tamanho.test.js`.
10. [verified] `AGENTS.md`, its template, the Cursor rule, its template, the prompt pulse and `work --help` state the direct track — verified by `packages/doctrina-cli/test/as-tres-trilhas-por-tamanho.test.js`.
11. [verified] a malformed suite is refused, an agent prompt carries no rubric, a triage suite under its floor fails naming the case and passes with --min lowered, and this repository's 64-case suite holds its floor — verified by `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`
12. [verified] Incident symptoms in English and Portuguese read as runtime; an opening authoring verb beats the deploy-job nouns, an opening maintenance verb reads chore, renaming a command reads product; the 100-case tuning suite holds 95% and the 50-case held-out suite, sharing no prompt with it, holds its measured floor — verified by `packages/doctrina-cli/test/o-classificador-le-o-sintoma.test.js`
13. [verified] A malformed outcome case is refused and this repository's 40-case suite is well formed with every case type; fake agents on disk prove a verify.json edit fails guard_intact, an opened change passes opened and fails closed, a write outside the cards fails in_scope, each case runs --repeat times, and a bare eval skips the suite — verified by `packages/doctrina-cli/test/o-agente-e-julgado-pelo-disco.test.js`
14. [verified] A modes object with one mode, or on a triage suite, is refused and this repository's five-task experiment suite is well formed with hidden tests; a fake agent's defect is found by the hidden test in both modes, direct runs without Doctrina and cards with the prefix, and --save keeps method, data and result — verified by `packages/doctrina-cli/test/o-experimento-compara-os-modos.test.js`

## Out of scope for this spec

- Opening, writing and closing the change a request becomes — covered by
  the `authoring` capability spec.
- The runtime checks `triage` runs over the contracts — their semantics
  are covered by the `gates` capability spec.
- Whether a fix restores specified behaviour: that judgement stays the
  agent's (ADR 0005).
