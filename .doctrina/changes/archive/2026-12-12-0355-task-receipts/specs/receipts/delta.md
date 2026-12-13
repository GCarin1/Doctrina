# Spec Delta — capability: receipts

**Operation:** ADDED
**Target spec on apply:** `.doctrina/specs/receipts/spec.md`

---

# Spec — Receipts

**Capability:** receipts
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Depends on:** authoring, gates
**Source:** `packages/doctrina-cli/src/lib/task-receipts.js`
**Last updated:** 2026-12-12
**Version:** 0.1.0

## Purpose

Define what makes a ticked task proven rather than claimed: the run of the
command its card declares, the receipt that run leaves, and the close's
re-check of every receipt it cannot take as it is (ADR 0043). The box
grammar and the tick's numbering belong to the `authoring` spec; the
close's other gates, to `gates`.

## Requirements (EARS)

### Ubiquitous

- The system shall read a task card's `Verify:` line as a command (the first backticked span when the line has one, else the whole value), as a declaration when it reads `manual — <what was seen>`, or as absent; and shall keep each task's receipt — the task, the kind, the command or what was seen, the exit, the duration and the fingerprint of the code it ran on (the working tree without `.doctrina/`) — in the change folder's `receipts.json`, with a hash of it kept outside the tree as its seal.

### Event-driven

- When `doctrina change tick` ticks a task whose card declares a Verify command, the system shall print the command, run it in the project root with a bound (300 seconds, or the card's `Timeout:`), write the receipt, and tick the box only when it exits 0; a failure or a HANG leaves the box open, exits with the gate class and stops the run at that task, ticking the tasks proven before it and naming the ones left.
- When `doctrina close` runs, the system shall, before applying anything, run again — each distinct command once — every ticked task whose Verify receipt is missing, failed, names another command, was taken on other code, or does not match its seal, refreshing the receipts; a failure shall stop the close with nothing written and name the task, the command and the exit.
- When `doctrina change check` runs, the system shall name each ticked task the close would run again and why, without running it, and the ticked tasks with no Verify line.
- When `doctrina close` closes a change with tasks declared `Verify: manual`, the system shall say in the sentence for the human which tasks were declared by hand and not run; and with ticked tasks that have no Verify line, it shall say they were ticked on someone's word.

### State-driven

### Unwanted-behavior (must-not)

- If a card says `Verify: manual` without what was seen, then the system shall not tick it, and shall name the form `Verify: manual — <what you saw, and where>`.

### Optional

## Acceptance criteria

1. [verified] A Verify that exits 3 is not ticked and `--all` stops there naming the boxes left, a passing one and a declaration are ticked with receipts, a bare `manual` is refused, a never-ending Verify with `Timeout: 1` is reported HANG; the close re-runs a task ticked by hand and refuses before the apply when it fails, re-runs a receipt edited by hand and one taken on other code, leaves an unchanged one alone, and names the declared task to the human — verified by `packages/doctrina-cli/test/o-pronto-tem-recibo.test.js`

## Out of scope for this spec

- The box grammar, the ordinals and what `--all` leaves for the close — the `authoring` spec.
- The project's own build gate, `doctrina verify` — the `safeguards` and `gates` specs.
