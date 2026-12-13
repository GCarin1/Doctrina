# Spec — Receipts

**Capability:** receipts
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Depends on:** authoring, gates
**Source:** `packages/doctrina-cli/src/lib/task-receipts.js`, `packages/doctrina-cli/src/lib/task-scope.js`, `packages/doctrina-cli/src/lib/risk-approval.js`, `packages/doctrina-cli/src/lib/dossier.js`, `packages/doctrina-cli/src/lib/card-levels.js`
**Last updated:** 2026-12-12
**Version:** 0.8.0

## Purpose

Define what makes a ticked task proven rather than claimed: the run of the
command its card declares, the receipt that run leaves, and the close's
re-check of every receipt it cannot take as it is (ADR 0043). The box
grammar and the tick's numbering belong to the `authoring` spec; the
close's other gates, to `gates`.

## Requirements (EARS)

### Ubiquitous

- The system shall read a task card's `Verify:` line as a command (the first backticked span when the line has one, else the whole value), as a declaration when it reads `manual — <what was seen>`, or as absent; and shall keep each task's receipt — the task, the kind, the command or what was seen, the exit, the duration and the fingerprint of the code it ran on (the working tree without `.doctrina/`) — in the change folder's `receipts.json`, with a hash of it kept outside the tree as its seal.
- The system shall read a change's scope as the union of its cards' Files: lines — a file, a directory and everything under it, or a glob — and the paths a person added with `doctrina change scope <id> --add <path> --reason`, kept with the reason in receipts.json; Doctrina's own files shall never be outside it, and a change whose cards carry no Files: line shall be reported as having no declared scope.

### Event-driven

- When `doctrina change tick` ticks a task whose card declares a Verify command, the system shall print the command, run it in the project root with a bound (300 seconds, or the card's `Timeout:`), write the receipt, and tick the box only when it exits 0; a failure or a HANG leaves the box open, exits with the gate class and stops the run at that task, ticking the tasks proven before it and naming the ones left.
- When `doctrina close` runs, the system shall, before applying anything, run again — each distinct command once — every ticked task whose Verify receipt is missing, failed, names another command, was taken on other code, or does not match its seal, refreshing the receipts; a failure shall stop the close with nothing written and name the task, the command and the exit.
- When `doctrina change check` runs, the system shall name each ticked task the close would run again and why, without running it, and the ticked tasks with no Verify line.
- When `doctrina close` closes a change with tasks declared `Verify: manual`, the system shall say in the sentence for the human which tasks were declared by hand and not run; and with ticked tasks that have no Verify line, it shall say they were ticked on someone's word.
- When a task's Verify fails, the system shall count the task's failures in a row in the receipt, with the last attempts' exit and output tail, through another command, text or position of its card; at the second it shall print both attempts and say to change the approach, and at the third it shall stop the change: `change tick`, `change check` and `doctrina close` shall refuse naming `doctrina change unblock <id> --reason`. Only a pass or a recorded decision starts the count again, and the dossier shows a Verify changed after it failed.
- When `doctrina change unblock <id> [n] --reason "<decision>"` runs in an interactive terminal on a stopped task, the system shall record the decision in receipts.json and start the count again; off a terminal it shall record nothing and exit with the precondition class, naming the person's command.
- When the tree holds changed files outside a change's scope and outside every other open change's scope, the system shall name them in `doctrina change scope`, `change check`, `review --change` and the close — warning by default, and with config "scope": "block" refusing the close before it applies anything; when an agent's edit tool writes such a file, the guard hook shall say so to the person and the agent without deciding the call.
- When a change's deltas touch a capability whose spec declares `**Risk:** high`, the system shall refuse `change tick` and `doctrina close`, and name the refusal in `change check`, until a person runs `doctrina change approve <id>` in an interactive terminal — which prints the plan and records the fingerprint of its cards (box state aside), scope additions and deltas — and shall treat the approval as fallen once that fingerprint changes; the guard hook shall ask before a write in such a change's scope while it is unapproved, and deny an agent's own `change approve` or `change unblock`.
- When `doctrina close` archives a change, the system shall write dossier.md and dossier.json beside the archived change, gathered from what it recorded — the requirements its deltas add, each proven criterion and its cited test, how each task was proven, the scope with each exception and its reason, the approval, each stop lifted and its reason, and the cost or not measured — and `doctrina delivery status` shall name each archived change's dossier.
- When a task card declares `Level: light | standard | strong`, the system shall show on the card the model .doctrina/config.json "levels" names for it, record the level in the task's receipt, and at the second failure in a row of its Verify recommend one level up, once; `doctrina metrics --levels` shall report the first-try rate per level from the receipts and suggest moving a level only for a group of 20 tasks or more, naming how many.
- When doctrina change tick --all ticks a task whose card has no Verify line, it shall say so as it ticks, naming the task as ticked on the agent's word.

### State-driven

### Unwanted-behavior (must-not)

- If a card says `Verify: manual` without what was seen, then the system shall not tick it, and shall name the form `Verify: manual — <what you saw, and where>`.
- If change check lists unchecked boxes, then it shall not suggest ticking them all at once.

### Optional

## Acceptance criteria

1. [verified] A Verify that exits 3 is not ticked and `--all` stops there naming the boxes left, a passing one and a declaration are ticked with receipts, a bare `manual` is refused, a never-ending Verify with `Timeout: 1` is reported HANG; the close re-runs a task ticked by hand and refuses before the apply when it fails, re-runs a receipt edited by hand and one taken on other code, leaves an unchanged one alone, and names the declared task to the human — verified by `packages/doctrina-cli/test/o-pronto-tem-recibo.test.js`
2. [verified] Two failures print both attempts and the advice; the third stops the tick, check names the stop and the close refuses even a task ticked by hand; another command, a declaration, another text, position or a removed card lifts nothing, a decision and a pass start the count again; unblock with no terminal exits 3 recording nothing and without a reason exits 2, and in a terminal (linux, through script) the next tick runs — verified by `packages/doctrina-cli/test/a-terceira-falha-para-a-change.test.js`
3. [verified] Files: entries match a file, a directory and a glob and Doctrina's files are always inside; a write outside is noted by the hook without a permission decision and listed by change scope, check and review; with scope block the close refuses before the apply until change scope --add records the file with its reason, which is required; a change with no Files: line is reported as having no declared scope — verified by `packages/doctrina-cli/test/o-escopo-vem-dos-cartoes.test.js`
4. [verified] spec set accepts --risk high or normal only; with Risk: high an unapproved change is refused by tick, check and close, the hook asks before a write in its scope and denies the agent's approve and unblock, approve off a terminal records nothing; the fingerprint ignores ticks and moves with a new card; approved in a terminal (linux, through script) the tick runs, and a scope addition makes the approval fall — verified by `packages/doctrina-cli/test/o-risco-alto-pede-aprovacao.test.js`
5. [verified] A closed change's archive holds dossier.md with its why, requirement, proven criterion and test, task and command, scope and cost not measured, and dossier.json with the proof; a change with an approval, a lifted stop, a scope exception and a manual declaration names each in its dossier — verified by `packages/doctrina-cli/test/o-close-escreve-o-dossie.test.js`
6. [verified] A card shows its level's model and levels is a known config key; the second failure recommends one level up and neither the first nor the third does; the receipt keeps the level and metrics --levels gives the rate with no suggestion under 20 tasks; over 20 tasks, easy work suggests a level down and hard work a level up — verified by `packages/doctrina-cli/test/o-cartao-recomenda-o-modelo.test.js`
7. check names ticking each box and tick --all names the unproven tick, verified by `packages/doctrina-cli/test/o-tick-em-massa-avisa.test.js`

## Out of scope for this spec

- The box grammar, the ordinals and what `--all` leaves for the close — the `authoring` spec.
- The project's own build gate, `doctrina verify` — the `safeguards` and `gates` specs.
