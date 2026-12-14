// @ts-check
import { parseChecklist, getSection, getHeader, parseChangeTitle } from "../lib/doc-model.js";
import path from "node:path";
import process from "node:process";
import { eolOf, exists, isDir, isFile, lineCount, mkdirp, move, read, relPath, remove, walk, withEol, write } from "../lib/fs-ops.js";
import { diffLines, formatUnified } from "../lib/diff.js";
import { locateTemplatesDir, loadTemplateTree, materialiseEntry } from "../lib/templates.js";
import * as idx from "../lib/index-json.js";
import { archivedChangeEntry, deriveIndex, listHeader } from "../lib/scan.js";
import { extractOps, applyOps } from "../lib/spec-ops.js";
import { printAdrCheckpoint } from "../lib/adr-guard.js";
import { GATES, TRANSITIONS, attestingGate, checkTransition, recordForcedGap } from "../lib/gates.js";
import { today } from "../lib/dates.js";
import { flagAll, flagBool, flagString } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { appendLedgerLine, archivedLine, abandonedLine } from "../lib/ledger.js";
import { suggest } from "../lib/suggest.js";
import { confirm, isInteractive } from "../lib/prompt.js";
import { cardFields, cardLines, taskCard, waitingOn } from "../lib/task-card.js";
import { levelOf, levelUp, modelFor } from "../lib/card-levels.js";
import { EXIT } from "../lib/exit-codes.js";
import { ensureDoctrinaProject, refuseChangeRef } from "../lib/project.js";
import { renumberChange } from "../lib/change-numbers.js";
import { appliedDeltas, deltaFingerprint, deltaKey, pendingOps, recordAppliedDeltas } from "../lib/applied-deltas.js";
import { parseOperation, parseCapabilityFromDelta, isUntouchedScaffold } from "../lib/doc-model.js";
import { changeNew, addDeltaOps, adviceLines, deltaAdvice } from "../lib/change-ops.js";
import { afterApplyRefusals, openQuestions } from "../lib/close-preflight.js";
import { propertyShape } from "../lib/properties.js";
import { addToScope, changeScope, outsideScope, scopeFindings } from "../lib/task-scope.js";
import { approvalRefusal, approvalState, recordApproval } from "../lib/risk-approval.js";
import { missingReviewRefusal, readFindings } from "../lib/adversarial-review.js";
import { exceptionGiven, isExcepted, pendingDecisions, recordException } from "../lib/person-decisions.js";
import { recordFailure } from "../lib/failure-log.js";
import { changedFiles } from "../lib/git.js";
import { STOP_AFTER, TICK_TIMEOUT, codeFingerprint, readReceipts, recordUnblock, runVerify, staleReason, stoppedTasks, taskVerifies, writeReceipt } from "../lib/task-receipts.js";
import { scanText } from "../lib/clarify-scan.js";

const SUBCOMMANDS = ["new", "apply", "archive", "check", "tick", "unblock", "scope", "approve", "abandon", "renumber", "delta", "card", "fill"];

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
/** Set by `doctrina close` around its apply step (change 0380): the next step is the close's own. */
export const applyContext = { fromClose: false };

export const flags = { boolean: ["json", "all", "chore", "design", "force", "no-spec", "verbose"], string: ["affects", "reason", "requirement", "criterion", "property", "bump", "op", "replace-requirement", "extend-requirement", "replace-criterion", "cite-criterion", "append-header", "append-section", "replace-section", "what", "scope", "task", "add"] };

export async function run(positional, flags) {
  const sub = positional[0];
  switch (sub) {
    case "new":
      return changeNew(positional.slice(1), flags);
    case "apply":
      return forEachId(positional.slice(1), "apply", (id) => changeApply([id], flags));
    case "archive":
      return forEachId(positional.slice(1), "archive", (id) => changeArchive([id], flags));
    case "check":
      return forEachId(positional.slice(1), "check", (id) =>
        changeCheck(id, { verbose: flagBool(flags, "verbose", false) }));
    case "tick":
      return changeTick(positional.slice(1), flags);
    case "unblock":
      return changeUnblock(positional.slice(1), flags);
    case "scope":
      return changeScopeCmd(positional.slice(1), flags);
    case "approve":
      return changeApprove(positional.slice(1));
    case "abandon":
      return await changeAbandon(positional.slice(1), flags);
    case "renumber":
      return changeRenumber(positional.slice(1));
    case "delta":
      return changeDelta(positional.slice(1), flags);
    case "card":
      return changeCard(positional.slice(1));
    case "fill":
      return changeFill(positional.slice(1), flags);
    default:
      console.error(c.red("error:") + ` unknown change subcommand "${sub ?? ""}"`);
      const guess = suggest(sub, SUBCOMMANDS);
      console.error(c.gray("hint: ") + (guess
        ? `did you mean \`doctrina change ${guess}\`?`
        : `available: ${SUBCOMMANDS.join(", ")}`));
      return 2;
  }
}

// `change fill <id> [--what] [--scope] [--task]...` (change 0315, field
// report P4): the proposal's What and Scope and the task list were written
// by hand in every change, and a project wrote its own `finish.py` to do it.
// Each flag fills its part — an unwritten section's placeholder is replaced,
// a written one gains the text — and tasks replace the scaffold's empty
// boxes first, then are appended.
function changeFill(args, flags) {
  const id = args[0];
  // Each value is a bullet: "- " is added (a value starting with "-" would
  // read as a flag, so the text is passed without it).
  const bullet = (/** @type {string} */ v) => (/^\s*[-*]\s/.test(v) ? v : `- ${v}`);
  const what = flagAll(flags, "what").map(bullet);
  const scope = flagAll(flags, "scope").map(bullet);
  const tasks = flagAll(flags, "task");
  const affects = flagString(flags, "affects");
  if (!id || what.length + scope.length + tasks.length === 0 && affects === undefined) {
    console.error(c.red("error:") + " change fill requires <id> and at least one of --what, --scope, --task, --affects");
    console.error(c.gray("hint: ") + 'example: doctrina change fill 0042-refunds --what "spec billing: refunds" --task "refund endpoint" --task "refund test"');
    return EXIT.USAGE;
  }
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isFile(path.join(changeDir, "proposal.md"))) {
    console.error(c.red("error:") + ` no open change "${id}" (.doctrina/changes/${id}/proposal.md)`);
    return EXIT.USAGE;
  }
  const done = [];
  // The proposal's Affects specs header, set whole (change 0382): a guessed
  // capability stayed in it after its delta was removed, and no command
  // could take it out.
  if (affects !== undefined) {
    const caps = affects.split(/[,\s]+/).map((v) => v.replace(/`/g, "").trim()).filter(Boolean);
    const bad = caps.filter((v) => !/^[a-z0-9][a-z0-9-]*$/.test(v));
    if (bad.length > 0) {
      console.error(c.red("error:") + ` --affects takes capability names: ${bad.join(", ")} ${bad.length === 1 ? "is" : "are"} not one — nothing written`);
      return EXIT.USAGE;
    }
    const proposalPath = path.join(changeDir, "proposal.md");
    const text = read(proposalPath);
    const re = /^(-[ \t]+\*\*Affects specs:\*\*)[^\r\n]*/m;
    if (!re.test(text)) {
      console.error(c.red("error:") + " proposal.md has no `- **Affects specs:**` header — nothing written");
      return EXIT.GATE;
    }
    write(proposalPath, text.replace(re, `$1 ${caps.length ? caps.join(", ") : "(none)"}`), { force: true });
    done.push(`Affects specs (${caps.length ? caps.join(", ") : "none"})`);
  }
  if (what.length + scope.length > 0) {
    const proposalPath = path.join(changeDir, "proposal.md");
    let text = read(proposalPath);
    for (const [heading, values] of /** @type {[string, string[]][]} */ ([["What", what], ["Scope boundaries", scope]])) {
      if (values.length === 0) continue;
      const filled = fillSection(text, heading, values);
      if (filled === null) {
        console.error(c.red("error:") + ` proposal.md has no "## ${heading}" section — nothing written`);
        return EXIT.GATE;
      }
      text = filled;
      done.push(`${heading} (${values.length} line${values.length === 1 ? "" : "s"})`);
    }
    write(proposalPath, text, { force: true });
  }
  if (tasks.length > 0) {
    const tasksPath = path.join(changeDir, "tasks.md");
    const lines = (isFile(tasksPath) ? read(tasksPath) : `# Tasks — Change ${id}\n`).split(/\r?\n/);
    // A task may carry its card's lines after a bar (change 0337, round 6):
    // "write the endpoint | Files: src/x.js | Verify: npm test". Both
    // workspace runs wrote that, and got one long line. A bar not followed by
    // a "Name:" stays part of the text.
    const taskLines = (/** @type {string} */ t) => {
      const parts = t.split(/\s*\|\s*(?=[A-Za-z][A-Za-z ]{0,20}:)/);
      return [`- [ ] ${parts[0].trim()}`, ...parts.slice(1).map((d) => `  ${d.trim()}`)];
    };
    const queue = [...tasks];
    for (let i = 0; i < lines.length && queue.length > 0; i++) {
      if (/^\s*-\s+\[ \]\s*$/.test(lines[i])) {
        const block = taskLines(/** @type {string} */ (queue.shift()));
        lines.splice(i, 1, ...block);
        i += block.length - 1;
      }
    }
    if (queue.length > 0) {
      let last = -1;
      lines.forEach((l, i) => { if (/^\s*-\s+\[[ xX]\]/.test(l)) last = i; });
      // After the last box and the card lines indented under it.
      let at = last >= 0 ? last + 1 : lines.length;
      while (last >= 0 && at < lines.length && /^\s+\S/.test(lines[at])) at++;
      lines.splice(at, 0, ...queue.flatMap(taskLines));
    }
    // A scaffold box left empty is a placeholder the tasks given did not
    // need: `change tick` refuses it and the archive counts it (change 0318).
    for (let i = lines.length - 1; i >= 0; i--) if (/^\s*-\s+\[ \]\s*$/.test(lines[i])) lines.splice(i, 1);
    write(tasksPath, lines.join("\n").replace(/\n*$/, "\n"), { force: true });
    done.push(`${tasks.length} task${tasks.length === 1 ? "" : "s"}`);
  }
  console.log(c.green("filled ") + `${id}: ${done.join(", ")}`);
  console.log(c.gray("next: ") + `doctrina change check ${id}`);
  return EXIT.OK;
}

/**
 * Replace a section's unwritten body (its placeholder comment, or nothing)
 * with `values`, or append them to a body already written. Null when the
 * section is absent.
 * @param {string} text
 * @param {string} heading
 * @param {string[]} values
 */
function fillSection(text, heading, values) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i").test(l));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  if (end < 0) end = lines.length;
  const body = lines.slice(start + 1, end);
  const written = body.join("\n").replace(/<!--[\s\S]*?-->/g, "").trim() !== "";
  const next = written
    ? [...body.slice(0, body.length - (body.length - body.findLastIndex((l) => l.trim() !== "")) + 1), ...values, ""]
    : ["", ...values, ""];
  lines.splice(start + 1, end - start - 1, ...next);
  return lines.join("\n");
}

// `change card <id> [<n>]` (change 0222, ADR 0030): one task as an executor
// receives it — the task and the lines under it, the change's why, the spec
// cut to the task, and what to do when done. The executor does not see the
// planner's conversation; the card is its whole context.
function changeCard(args) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change card requires <id> [task number]");
    return EXIT.USAGE;
  }
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  if (!isDir(path.join(projectRoot, ".doctrina", "changes", id))) {
    console.error(c.red("error:") + ` change "${id}" not found at .doctrina/changes/${id}`);
    return EXIT.USAGE;
  }
  let ordinal = null;
  if (args[1] !== undefined) {
    ordinal = Number(args[1]);
    if (!Number.isInteger(ordinal) || ordinal < 1) {
      console.error(c.red("error:") + ` task number must be a positive integer (got "${args[1]}")`);
      return EXIT.USAGE;
    }
  }
  const { card, reason } = taskCard(projectRoot, id, ordinal);
  if (!card) {
    console.log(c.gray(reason));
    return (reason ?? "").startsWith("every task") ? EXIT.OK : EXIT.PRECONDITION;
  }
  for (const line of cardLines(card, projectRoot)) console.log(line);
  return EXIT.OK;
}

// Enforce a lifecycle transition's preconditions from the shared gate map.
// One implementation, so every driver of a transition refuses — and
// explains, and forces — identically (C6).
//
// Returns `{ ok, forced }`. `forced` carries the blockers that were waved
// through, for the caller to record ONCE THE TRANSITION HAS ACTUALLY
// HAPPENED — see `recordForcedGap` below. This used to record here, at the
// moment the gate was overridden, which wrote history for an event that had
// not occurred yet and often never would: `change apply --force` on a
// change with an unappliable ops block logged "forced apply past 3
// blockers" while the apply wrote nothing, the spec stayed byte-identical
// and the proposal stayed `proposed` (third audit, finding 3). The ledger
// is the readable source of what happened to the tree; an attempt that
// changed nothing did not happen to it.
function enforceTransition(projectRoot, id, changeDir, transition, flags) {
  const force = flagBool(flags, "force", false);
  const { ok, blockers } = checkTransition(projectRoot, changeDir, transition);
  if (ok) return { ok: true, forced: null };

  const label = TRANSITIONS[transition].label;
  // A person's decision (change 0394): --force alone never waives one.
  const decisions = blockers.filter((b) => GATES[b.gate].person);
  const reason = flagString(flags, "reason") ?? "";
  const given = decisions.length > 0 ? exceptionGiven({ force, reason, interactive: isInteractive() }) : null;
  if (force && given && !given.ok) {
    console.error(c.red("error:") + ` refusing to ${transition} "${id}" — ${decisions.length === 1 ? "a decision that is" : `${decisions.length} decisions that are`} a person's, not waived by --force:`);
    for (const b of decisions) console.error(`  - ${b.message}`);
    console.error(c.gray("hint: ") + `${given.why} — an agent stops here and tells the person`);
    return { ok: false, forced: null };
  }
  if (!force) {
    console.error(c.red("error:") + ` refusing to ${transition} "${id}" — ${blockers.length} blocker${blockers.length === 1 ? "" : "s"}:`);
    for (const b of blockers) console.error(`  - [${b.gate}] ${b.message}`);
    const reruns = [...new Set(blockers.map((b) => GATES[b.gate].rerun(id)))];
    console.error(c.gray("hint: ") + `fix them (${reruns.join(" · ")})` + (decisions.length === blockers.length ? "" : `, or pass --force to ${transition} anyway (records the gap${decisions.length > 0 ? "; a person's decision is not waived by it" : ""})`));
    return { ok: false, forced: null };
  }
  console.log(c.yellow("warn:") + ` ${label} "${id}" with ${blockers.length} blocker${blockers.length === 1 ? "" : "s"} (--force):`);
  for (const b of blockers) console.log(c.yellow("  - ") + `[${b.gate}] ${b.message}`);
  if (decisions.length === 0) return { ok: true, forced: blockers };
  const points = pendingDecisions(projectRoot, changeDir).filter((d) => decisions.some((b) => b.message === d.message));
  recordException(changeDir, points.map((d) => d.point), reason.trim());
  console.log(c.yellow("exception ") + `recorded in receipts.json — "${reason.trim()}"`);
  return { ok: true, forced: [...blockers.filter((b) => !GATES[b.gate].person), ...points.map((d) => ({ gate: d.point, message: `${d.short} — a person's exception: "${reason.trim()}"` }))] };
}

// Batch driver (operator review 2026-07-19 §3.5/§4.5): apply/archive/check
// accept multiple ids so a backlog closes without a bash loop. Each id runs
// independently — one failure does not stop the rest — and the exit code is
// the worst one seen. `new` and `abandon` stay single-id on purpose (creation
// wants a title; abandonment is destructive and deserves one deliberate call).
async function forEachId(ids, name, one) {
  if (ids.length === 0) {
    console.error(c.red("error:") + ` change ${name} requires at least one <id>`);
    return 2;
  }
  let worst = 0;
  for (const id of ids) {
    const refused = refuseChangeRef(id);
    if (refused !== null) { worst = Math.max(worst, refused); continue; }
    if (ids.length > 1) {
      console.log("");
      console.log(c.bold(`──── change ${name} ${id}`));
    }
    let code;
    try {
      code = await one(id);
    } catch (err) {
      // A TYPED error is a condition of the RUN, not a verdict on this id:
      // "not a Doctrina project" is equally true of every id, and the class
      // it carries is the whole point of the contract. Flattening it to 1
      // here made `change apply|archive|check` answer "fix your work and
      // retry" where `change new`, one switch arm away, answered "run the
      // setup command first" — same condition, same sentence, two codes.
      // The entrypoint owns the mapping and prints the remedy; let it.
      if (err && typeof err.exitCode === "number") throw err;
      console.error(c.red("error:") + ` ${err.message}`);
      code = 1;
    }
    worst = Math.max(worst, code);
  }
  if (ids.length > 1) {
    console.log("");
    console.log(worst === 0
      ? c.green("ok") + ` all ${ids.length} changes passed ${name}`
      : c.red("fail") + ` at least one change failed ${name}`);
  }
  return worst;
}


function changeApply(args, flags) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change apply requires <id>");
    return 2;
  }
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return EXIT.USAGE;
  }

  // Gate parity (C6). `apply` used to mutate specs with no preconditions,
  // so `analyze` could exit 1 on a change and `apply` would write it anyway
  // and exit 0 — through the very analyze → apply path the docs prescribe.
  // The preconditions now come from the shared map, so what guards a
  // transition does not depend on which command drove it.
  // Applying twice is silent corruption. The ops verbs are ADDITIVE —
  // `append-requirement` appends, `bump-version` bumps — so a second pass
  // duplicates every requirement and criterion the delta carries and bumps
  // the version again. `apply` stamps the proposal `applied` on success, so
  // that stamp is the guard. (Found by `close` re-running apply on an
  // already-applied change and doubling 15 requirements on this repo.)
  const proposalPath = path.join(changeDir, "proposal.md");
  const alreadyApplied = isFile(proposalPath)
    && (getHeader(read(proposalPath), "Status") ?? "").trim().toLowerCase() === "applied";
  const allDeltas = walk(path.join(changeDir, "specs")).filter((p) => p.endsWith("delta.md"));
  // WHICH deltas the stamp covers (change 0247). The stamp is the change's,
  // and a change is not finished when it is stamped: a close that applied
  // and then stopped at a later gate leaves it `applied`, and the fix for
  // that gate is often one more delta. The stamp said "nothing to do", the
  // close went on, and the change was archived naming a spec it had never
  // touched. The record names each delta that was applied, with what it held.
  /** @type {Map<string, Set<number> | null> | null} delta → the ops still to apply (null: the whole delta) */
  let lateOnly = null;
  if (alreadyApplied && !flagBool(flags, "force", false)) {
    const record = appliedDeltas(read(proposalPath));
    const late = new Map();
    const edited = [];
    for (const p of record ? allDeltas : []) {
      const recorded = record?.get(deltaKey(changeDir, p));
      if (!recorded) {
        late.set(p, null);
        continue;
      }
      const { fresh, gone } = pendingOps(recorded, deltaFingerprint(read(p)));
      if (gone) edited.push(p);
      else if (fresh.length > 0) late.set(p, new Set(fresh));
    }
    if (edited.length > 0) {
      console.error(c.red("error:") + ` ${edited.map((p) => relPath(changeDir, p)).join(", ")}: an op that was already applied changed or was removed — the spec holds what it wrote, and applying the delta again would add to that, not replace it`);
      console.error(c.gray("hint: ") + "restore the op as it was applied and add the correction as a new op (`replace-requirement`, `replace-criterion`, `doctrina change delta`), or revert the spec to its pre-apply state and run `doctrina change apply " + id + " --force`");
      return 1;
    }
    if (late.size === 0) {
      console.log(c.gray("skip ") + `change "${id}" is already applied — nothing to do`);
      console.log(c.gray("The ops verbs are additive: applying twice duplicates every"));
      console.log(c.gray("requirement this delta carries. Re-apply anyway with --force"));
      console.log(c.gray("only after reverting the specs to their pre-apply state."));
      return 0;
    }
    const what = [...late].map(([p, ops]) => `${relPath(changeDir, p)}${ops ? ` (${ops.size} new op${ops.size === 1 ? "" : "s"})` : ""}`).join(", ");
    console.log(c.gray("note: ") + `change "${id}" was applied before this was added — applying only ${what}`);
    lateOnly = late;
  }

  // The skip above comes FIRST (change 0221): the apply gate is a pre-apply
  // question, and on an applied change its ADDED check reads the content the
  // apply wrote as a conflict — which refused the resume of a killed close.
  const applyGate = lateOnly ? { ok: true, forced: null } : enforceTransition(projectRoot, id, changeDir, "apply", flags);
  if (!applyGate.ok) return 1;

  const deltaFiles = lateOnly ? [...lateOnly.keys()] : allDeltas;
  const date = today();
  let errors = 0;
  let writes = 0;
  let manual = 0;

  if (deltaFiles.length === 0) {
    console.log(c.yellow("note:") + " no spec deltas in this change. Marking proposal as applied.");
  }

  for (const deltaPath of deltaFiles) {
    const rel = relPath(changeDir, deltaPath);
    const text = read(deltaPath);
    const op = parseOperation(text);
    const capability = parseCapabilityFromDelta(text, deltaPath);
    if (!op || !capability) {
      console.error(c.red("error:") + ` cannot parse Operation or capability in ${rel}`);
      errors += 1;
      continue;
    }
    const targetPath = path.join(projectRoot, ".doctrina", "specs", capability, "spec.md");

    if (op === "ADDED") {
      // The canonical new-capability flow is `spec new <cap>` (which creates
      // the file) → write the ADDED delta — so "target already exists" is the
      // NORMAL case, not a conflict. When the existing spec is still the
      // untouched `spec new` scaffold, ADDED means "replace the placeholder
      // with the real spec" and applies as a whole-file write. Only a spec
      // with real content refuses, since overwriting it would destroy truth.
      if (exists(targetPath) && !isUntouchedScaffold(read(targetPath), capability)) {
        console.error(c.red("error:") + ` ADDED delta targets existing spec ${relPath(projectRoot, targetPath)} with real content — refusing to overwrite`);
        console.error(c.gray("hint: ") + "use a MODIFIED delta (with an ```ops block for bookkeeping edits), or REMOVE the spec first if it is truly being replaced");
        errors += 1;
        continue;
      }
      const replacing = exists(targetPath);
      const body = extractDeltaBody(text);
      write(targetPath, body, { force: replacing });
      writes += 1;
      console.log(c.green("applied[ADDED]") + ` ${relPath(projectRoot, targetPath)}` +
        (replacing ? c.gray(" (replaced the untouched spec-new scaffold)") : ""));
    } else if (op === "REMOVED") {
      if (!exists(targetPath)) {
        console.log(c.yellow("warn:") + ` REMOVED delta targets missing spec ${relPath(projectRoot, targetPath)} — skipping`);
        continue;
      }
      remove(targetPath);
      writes += 1;
      console.log(c.green("applied[REMOVED]") + ` ${relPath(projectRoot, targetPath)}`);
    } else if (op === "MODIFIED") {
      // A MODIFIED delta is applied mechanically when it carries a structured
      // `ops` block (set-header / bump-version / set-criterion / ...; F3);
      // otherwise it falls back to the historical manual-merge pointer, so
      // prose deltas keep working unchanged.
      const only = lateOnly?.get(deltaPath) ?? null;
      const ops = extractOps(text).filter((_op, i) => only === null || only.has(i));
      if (ops.length === 0) {
        console.log(c.yellow("manual[MODIFIED]") + ` merge ${relPath(projectRoot, deltaPath)} into ${relPath(projectRoot, targetPath)} by hand (no ops block)`);
        manual += 1;
      } else if (!exists(targetPath)) {
        console.error(c.red("error:") + ` MODIFIED delta targets missing spec ${relPath(projectRoot, targetPath)}`);
        errors += 1;
      } else {
        const result = applyOps(read(targetPath), ops);
        if (result.errors.length > 0) {
          console.error(c.red("error:") + ` ${result.errors.length} operation error${result.errors.length === 1 ? "" : "s"} in ${rel} — spec left untouched:`);
          for (const e of result.errors) console.error(`  - ${e}`);
          errors += 1;
        } else {
          const advice = deltaAdvice(projectRoot, read(targetPath), result.text, result.replaced);
          write(targetPath, result.text, { force: true });
          writes += 1;
          console.log(c.green("applied[MODIFIED]") + ` ${relPath(projectRoot, targetPath)} (${result.applied.length} op${result.applied.length === 1 ? "" : "s"})`);
          for (const s of result.applied) console.log(c.gray(`    · ${s}`));
          for (const l of adviceLines(advice, relPath(projectRoot, targetPath))) console.log(c.yellow("! ") + l);
        }
      }
    } else {
      console.error(c.red("error:") + ` unknown Operation "${op}" in ${rel}`);
      errors += 1;
    }
  }

  // Flip proposal status from "proposed" to "applied" when fully successful.
  // Zero-delta changes are trivially successful (no work to fail), so they
  // also flip — otherwise metadata-only changes are stuck at "proposed".
  let flippedToApplied = false;
  if (errors === 0 && manual === 0) {
    const proposalPath = path.join(changeDir, "proposal.md");
    if (exists(proposalPath)) {
      const txt = read(proposalPath);
      const updated = txt.replace(
        /^(-\s+\*\*Status:\*\*)\s+proposed\s*$/m,
        `$1 applied\n- **Applied:** ${date}`,
      );
      if (updated !== txt) {
        write(proposalPath, updated, { force: true });
        console.log(c.green("status") + " proposal.md → applied");
        flippedToApplied = true;
      }
      // Every delta the proposal's stamp now covers, with what it held.
      const stamped = read(proposalPath);
      const withRecord = recordAppliedDeltas(stamped, allDeltas.map((p) => [deltaKey(changeDir, p), deltaFingerprint(read(p))]));
      if (withRecord !== stamped) write(proposalPath, withRecord, { force: true });
    }
  }

  // Update the index whenever specs changed (ADDED / REMOVED / MODIFIED-ops)
  // or the proposal flipped to applied. The files are the source of truth, so
  // rather than patch entry by entry — the old path that let a spec's
  // version/implementation text drift from the index, and forced a manual
  // lockstep bump (F3 / G5 / G7 / G8) — the index is rebuilt from the
  // now-updated tree in one shot. This keeps `index rebuild --check` green
  // immediately after apply.
  if (writes > 0 || flippedToApplied) {
    const current = idx.load(projectRoot);
    const derived = deriveIndex(projectRoot, current);
    derived.last_updated = date;
    idx.save(projectRoot, derived);
  }

  console.log("");
  // The gap is history only once the transition happened. An apply that
  // errored wrote nothing and left the proposal `proposed`, so there is
  // nothing for the ledger to record (change 0096).
  if (applyGate.forced && errors === 0) {
    recordForcedGap(projectRoot, id, "apply", applyGate.forced);
  }
  console.log(c.bold("Apply summary:") + ` ${writes} written, ${manual} manual, ${errors} errors.`);
  if (manual > 0) {
    console.log(`Resolve manual merges, then run ${c.cyan(`doctrina close ${id}`)} — it skips the apply already done.`);
  } else if (errors === 0 && !applyContext.fromClose) {
    // The close, not the archive (change 0380): the archive is the one path
    // past verify, coverage and the docs gate; and inside a close the next
    // step is the close's own, so nothing is said.
    console.log(`Next: ${c.cyan(`doctrina close ${id}`)} — it skips the apply already done and runs the gates.`);
  }
  return errors > 0 ? 1 : 0;
}

// Pre-close dry-run (operator review 2026-07-19 §4.4): everything analyze,
// apply, and archive would refuse, listed BEFORE any of them runs, with the
// remediation next to each finding. Read-only — the per-change `doctor`.
async function changeCheck(id, { verbose = false } = {}) {
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return EXIT.USAGE;
  }

  let failures = 0;

  // 1. Structural analysis — same checks analyze runs before an apply.
  console.log(c.gray("──── 1/3 structure"));
  const analyze = await import("./analyze.js");
  if ((await analyze.run([id], new Map())) !== 0) failures += 1;

  // 2. Ops dry-run: execute every MODIFIED delta's ops block against the
  //    target spec in memory. An op that would fail at apply time (missing
  //    header, no such criterion, unknown verb) is reported here, not days
  //    later; a delta with no ops block is flagged as a manual merge so the
  //    close is planned around it instead of surprised by it.
  console.log(c.gray("──── 2/3 ops dry-run (what apply would do)"));
  const deltaFiles = walk(path.join(changeDir, "specs")).filter((p) => p.endsWith("delta.md"));
  let opsFindings = 0;
  for (const deltaPath of deltaFiles) {
    const text = read(deltaPath);
    if (parseOperation(text) !== "MODIFIED") continue;
    const capability = parseCapabilityFromDelta(text, deltaPath);
    const rel = relPath(projectRoot, deltaPath);
    const ops = extractOps(text);
    if (ops.length === 0) {
      console.log(c.yellow("⚠ ") + `${rel}: no ops block — apply will print a manual-merge pointer`);
      continue;
    }
    const targetPath = path.join(projectRoot, ".doctrina", "specs", capability ?? "", "spec.md");
    if (!capability || !exists(targetPath)) {
      console.log(c.red("✗ ") + `${rel}: MODIFIED targets missing spec`);
      opsFindings += 1;
      continue;
    }
    const result = applyOps(read(targetPath), ops);
    if (result.errors.length > 0) {
      console.log(c.red("✗ ") + `${rel}: ${result.errors.length} op error${result.errors.length === 1 ? "" : "s"} (apply would refuse):`);
      for (const e of result.errors) console.log(`    - ${e}`);
      opsFindings += 1;
    } else {
      console.log(c.green("✓ ") + `${rel}: ${result.applied.length} op${result.applied.length === 1 ? "" : "s"} would apply cleanly`);
      // What clarify will say about the spec once this lands (change 0232):
      // the smells the merged spec has and the current one does not.
      // Advisory — clarify is not a close gate — but a project that runs
      // `clarify --all` in its build learned about the word mid-close.
      for (const smell of newSmells(read(targetPath), result.text, projectRoot)) {
        console.log(c.yellow("! ") + `${rel}: writes ${smell.rule} "${smell.token}" into ${capability}'s spec — ${smell.hint} (\`clarify\` flags it after apply)`);
      }
      for (const l of adviceLines(deltaAdvice(projectRoot, read(targetPath), result.text, result.replaced), relPath(projectRoot, targetPath))) console.log(c.yellow("! ") + l);
    }
  }
  if (deltaFiles.length === 0) console.log(c.gray("- no spec deltas"));
  if (opsFindings > 0) failures += 1;

  // --verbose: the per-delta preview the removed `change diff` printed. The dry-run
  // above says whether the ops WOULD apply; this says what the file would
  // look like afterwards, which is the question the separate command existed
  // to answer (change 0049).
  if (verbose && deltaFiles.length > 0) {
    console.log(c.gray("──── deltas in full (--verbose)"));
    if (printDeltaPreview(projectRoot, changeDir, deltaFiles) > 0) failures += 1;
  }

  // 3. Archive gate preview: what archive will refuse, listed with the fix.
  console.log(c.gray("──── 3/3 archive gate"));
  // Preview through the SAME map the transitions enforce, so `check` can
  // never disagree with what `apply` / `archive` will actually do (C6).
  const preview = checkTransition(projectRoot, changeDir, "archive", { closeAttests: true });
  // The person's decisions have lines of their own below, each with its way out.
  const own = preview.blockers.filter((b) => !GATES[b.gate].person);
  const archiveGate = { ...preview, blockers: own, ok: own.length === 0, gates: preview.gates.filter((g) => !GATES[g].person) };
  // The boxes the close ticks when its gates pass (change 0307).
  const attested = isFile(path.join(changeDir, "proposal.md"))
    ? parseChecklist(read(path.join(changeDir, "proposal.md")), { section: "Verification" }).filter((b) => !b.checked && attestingGate(projectRoot, b.text))
    : [];
  for (const b of attested) console.log(c.gray("· ") + `"${b.text.slice(0, 50)}${b.text.length > 50 ? "…" : ""}" — the close ticks it when ${attestingGate(projectRoot, b.text)} passes`);
  if (archiveGate.ok) {
    console.log(c.green("✓ ") + `archive gate clear (${archiveGate.gates.join(" + ")})`);
  } else {
    failures += 1;
    for (const b of archiveGate.blockers) console.log(c.red("✗ ") + `[${b.gate}] ${b.message}`);
    // Each as its proof passes, never in bulk ahead of it (change 0381).
    console.log(c.gray("    tick each as its work lands — a card with a Verify: line is ticked only when that command passes: ") + c.cyan(`doctrina change tick ${id} <n>`));
  }
  // What the close asks before it applies (change 0341): the same function,
  // so "ready to close" never meets a close that refuses at coverage.
  const applied = (listHeader(isFile(path.join(changeDir, "proposal.md")) ? read(path.join(changeDir, "proposal.md")) : "", "Status") ?? "").toLowerCase() === "applied";
  if (!applied) {
    const refusals = afterApplyRefusals(projectRoot, changeDir);
    if (refusals.length > 0) failures += 1;
    for (const r of refusals) console.log(r.startsWith("  ") ? `    ${r.trim()}` : c.red("✗ ") + `[close] ${r}`);
  }
  // The receipts (change 0355): what the close will run again, said here
  // without running it — a check stays a read.
  const ticked = taskVerifies(changeDir).filter((t) => t.checked);
  if (ticked.some((t) => t.verify.kind === "run")) {
    const fp = codeFingerprint(projectRoot);
    for (const t of ticked) {
      const why = staleReason(projectRoot, t.receipt, t.verify, fp);
      if (why) console.log(c.gray("· ") + `task ${t.ordinal}: the close runs its Verify again (${why}) — \`${t.verify.kind === "run" ? t.verify.command : ""}\``);
    }
  }
  {
    const ar = isExcepted(changeDir, "approval") ? null : approvalRefusal(projectRoot, changeDir, id);
    if (ar) { failures += 1; console.log(c.red("✗ ") + `[approval] ${ar}`); }
  }
  {
    const mr = isExcepted(changeDir, "review") ? null : missingReviewRefusal(projectRoot, changeDir, id);
    if (mr) { failures += 1; console.log(c.red("✗ ") + `[review] ${mr}`); }
    const fd = readFindings(changeDir);
    const runnable = fd.findings.filter((f) => f.errors.length === 0).length;
    if (runnable > 0) console.log(c.gray("· ") + `the close runs the review's ${runnable} reproduction${runnable === 1 ? "" : "s"}; one that fails stops it (\`doctrina review --change ${id} --findings\` runs them now)`);
    for (const f of fd.findings.filter((x) => x.errors.length > 0)) console.log(c.yellow("! ") + `[review] ${f.errors.join("; ")}`);
  }
  {
    const sf = scopeFindings(projectRoot, id);
    if (sf.block) failures += 1;
    for (const l of sf.lines) console.log((sf.block ? c.red("✗ ") + "[scope] " : c.yellow("! ")) + l);
  }
  for (const t of stoppedTasks(changeDir)) {
    failures += 1;
    console.log(c.red("✗ ") + `[stopped] task ${t.task} failed its Verify ${t.failures} times in a row — a person runs \`doctrina change unblock ${id} --reason "<decision>"\``);
  }
  const unproven = ticked.filter((t) => t.verify.kind === "none").map((t) => t.ordinal);
  if (unproven.length) console.log(c.yellow("! ") + `task${unproven.length === 1 ? "" : "s"} ${unproven.join(", ")} ticked with no Verify line — on someone's word, not a run`);

  // Said, never a blocker (change 0353): the person who asked decides them,
  // and the close repeats them in the sentence for the human.
  for (const q of openQuestions(changeDir)) console.log(c.yellow("? ") + `open question (the close names it to the human): ${q}`);

  // Advisory (never gates): accepted ADRs citing the touched capabilities.
  const caps = [...new Set(deltaFiles.map((p) => parseCapabilityFromDelta(read(p), p)).filter(Boolean))].sort();
  console.log("");
  printAdrCheckpoint(projectRoot, caps, { c });

  console.log("");
  if (failures === 0) {
    console.log(c.green("ok") + ` ${id} is ready to close: ` + c.cyan(`doctrina close ${id}`));
    return 0;
  }
  console.log(c.red("fail") + ` ${failures} area${failures === 1 ? "" : "s"} would block the close — fix them first`);
  return 1;
}

// Bulk checkbox marking (operator review 2026-07-19 §3.5: "marcar checkbox
// não tem comando nenhum" — it was sed/Python by hand). With no args it
// LISTS the unchecked boxes with ordinals; `tick <id> 2 5` checks those;
// `tick <id> --all` checks everything (tasks.md + the proposal's
// ## Verification). Ticking is a claim of completion — the honest gate is
// still archive/verify; this only removes the mechanical friction.
// `change delta <id> <capability> [ops]` — write ops lines into the change's
// MODIFIED delta through the grammar `apply` reads (change 0205). Rendering
// only; lib/change-ops.js decides.
function changeDelta(args, flags) {
  const [id, capability, ...rest] = args;
  if (!id || !capability) {
    console.error(c.red("error:") + " change delta requires <id> <capability> and at least one operation");
    console.error(c.gray("hint: ") + "doctrina change delta <id> <capability> --requirement \"event: When <trigger>, the system shall <action>.\" --criterion \"[verified] <signal> — verified by `<test>`\" --bump minor");
    return EXIT.USAGE;
  }
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  if (!isDir(path.join(projectRoot, ".doctrina", "changes", id))) {
    console.error(c.red("error:") + ` change "${id}" not found at .doctrina/changes/${id}`);
    return EXIT.USAGE;
  }
  // In the order a reader expects them: requirement, criterion, any raw op,
  // and the bump last.
  // `--requirement`, `--criterion` and `--op` repeat (change 0228): each
  // occurrence is one op, in the order given. The parser keeps the last
  // value of a repeated flag, so reading them with flagString wrote one op
  // and reported success for a command line that asked for three.
  const lines = [];
  const raw = flagAll(flags, "op");
  if (raw.length === 0 && rest.length > 0) raw.push(rest.join(" "));
  const bump = flagString(flags, "bump");
  for (const r of flagAll(flags, "requirement")) lines.push(`append-requirement ${r}`);
  for (const r of flagAll(flags, "criterion")) lines.push(`append-criterion ${r}`);
  // In place (change 0288): agents changing "60 days" to "90" removed and
  // re-appended, renumbering the criterion, or hand-edited the block.
  for (const r of flagAll(flags, "replace-requirement")) lines.push(`replace-requirement ${r}`);
  for (const r of flagAll(flags, "replace-criterion")) lines.push(`replace-criterion ${r}`);
  for (const r of flagAll(flags, "extend-requirement")) lines.push(`extend-requirement ${r}`);
  for (const r of flagAll(flags, "cite-criterion")) lines.push(`cite-criterion ${r}`);
  for (const r of flagAll(flags, "append-header")) lines.push(`append-header ${r}`);
  for (const r of flagAll(flags, "append-section")) lines.push(`append-section ${r}`);
  for (const r of flagAll(flags, "replace-section")) lines.push(`replace-section ${r}`);
  // A criterion that claims something of every input (change 0254): the
  // mark is what makes coverage ask the cited test to be a property.
  for (const r of flagAll(flags, "property")) lines.push(`append-criterion [property] ${r.replace(/^\[property\]\s*/i, "")}`);
  lines.push(...raw);
  if (bump) lines.push(`bump-version ${bump}`);

  const r = addDeltaOps(projectRoot, id, capability, lines);
  if (r.code !== EXIT.OK) {
    console.error(c.red("error:") + ` ${r.error}`);
    for (const d of r.details ?? []) console.error(`  - ${d}`);
    if (r.hint) console.error(c.gray("hint: ") + r.hint);
    return r.code;
  }
  console.log(c.green(r.created ? "created" : "updated") + ` ${r.deltaRel}` +
    c.gray(` — ${lines.length} op${lines.length === 1 ? "" : "s"} added; the block now holds ${(r.block ?? []).length} (${(r.block ?? []).join(", ")}), and applies cleanly`));
  for (const n of r.numbers ?? []) console.log(c.gray(`    new ${n}`));
  for (const w of r.replaced ?? []) console.log(c.gray(`    ${w.verb} ${w.label} replaces: "${w.old.length > 90 ? w.old.slice(0, 87) + "…" : w.old}"`));
  // A delta that rewrites the contract and leaves the version (change 0339,
  // round 6): two changes added requirements and the spec stayed 0.1.0.
  const block = r.block ?? [];
  if (/** @type {any} */ (r).newCapability) {
    console.log(c.gray(`a new capability: the close writes .doctrina/specs/${capability}/spec.md from this body, at version 0.1.0`));
    // The template's text the body still carries (change 0403), said where
    // it was written; `change check` and the close refuse it.
    for (const l of /** @type {any} */ (r).leftovers ?? []) {
      console.log(c.yellow("! ") + `the new spec's ${l.name} is still the template's — \`doctrina change delta ${id} ${capability} ${l.fix}\`; change check and the close refuse it until then`);
    }
  } else if (!block.includes("bump-version") && block.some((v) => /-(requirement|criterion|section)$/.test(v))) {
    console.log(c.yellow("version: ") + `the delta changes ${capability}'s requirements or criteria and does not bump its version — add \`--bump minor\` (a new behaviour) or \`--bump patch\` (a correction); advice only`);
  }
  for (const l of r.advice ? adviceLines(r.advice, `.doctrina/specs/${capability}/spec.md`) : []) console.log(c.yellow("! ") + l);
  // The moment the requirement is written is the moment its proof is
  // chosen (change 0254): one that claims something of every input is told
  // so here, while the test for it does not exist yet.
  if (flagAll(flags, "property").length === 0) {
    let noted = 0;
    for (const req of flagAll(flags, "requirement")) {
      const shape = propertyShape(req.replace(/^[a-z-]+:\s*/i, ""));
      if (!shape) continue;
      noted++;
      console.log(c.yellow("note: ") + `"${req.length > 70 ? req.slice(0, 69) + "…" : req}" reads as ${shape.id === "invariant" ? "an invariant" : shape.id} — ${shape.property}.`);
    }
    if (noted > 0) {
      console.log(c.gray("  Advice only — the close does not ask for it. An example test proves the cases somebody thought of. If a failure here would be a bug, write a property test and claim it: ") +
        c.cyan(`doctrina change delta ${id} ${capability} --property "<what holds for every input> — verified by \`<the property test>\`"`));
    }
  }
  console.log(c.gray("Preview the merge: ") + c.cyan(`doctrina change check ${id} --verbose`));
  return EXIT.OK;
}

// `change unblock <id> [n] --reason "<decision>"` (change 0356): the stop
// after STOP_AFTER failures of one Verify is lifted by a PERSON. An agent's
// shell has no terminal, so the command refuses there — the same reason
// `change abandon` asks before it deletes. Not a signature: a person who
// runs it for the agent decides, and the reason is on the record.
function changeUnblock(args, flags) {
  const [id, rawTask] = args;
  const reason = (flagString(flags, "reason") ?? "").trim();
  if (!id || !reason) {
    console.error(c.red("error:") + ` change unblock requires <id> and --reason "<the decision>"`);
    console.error(c.gray("hint: ") + `doctrina change unblock <id> [task] --reason "a smaller task: split the parser change out"`);
    return EXIT.USAGE;
  }
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return EXIT.USAGE;
  }
  const task = rawTask === undefined ? undefined : Number(rawTask);
  if (task !== undefined && !(Number.isInteger(task) && task > 0)) {
    console.error(c.red("error:") + ` "${rawTask}" is not a task number`);
    return EXIT.USAGE;
  }
  const stopped = stoppedTasks(changeDir).filter((t) => task === undefined || t.task === task);
  if (stopped.length === 0) {
    console.error(c.red("error:") + ` ${task === undefined ? `no task of ${id} is stopped` : `task ${task} of ${id} is not stopped`} — nothing to unblock`);
    return EXIT.USAGE;
  }
  if (!isInteractive()) {
    console.error(c.red("error:") + ` change unblock records a person's decision and runs only in an interactive terminal — nothing was recorded`);
    console.error(c.gray("hint: ") + `an agent that hit this stops and tells the person: task${stopped.length === 1 ? "" : "s"} ${stopped.map((t) => t.task).join(", ")} of ${id} failed ${STOP_AFTER} times in a row; they run \`doctrina change unblock ${id} --reason "<decision>"\` themselves`);
    return EXIT.PRECONDITION;
  }
  const covered = recordUnblock(projectRoot, changeDir, { reason, task }) ?? [];
  console.log(c.green("unblocked ") + `task${covered.length === 1 ? "" : "s"} ${covered.join(", ")} of ${id} — "${reason}" recorded in receipts.json; the count starts again`);
  console.log(c.gray("next: ") + `change the card or the approach as decided, then \`doctrina change tick ${id} ${covered[0]}\``);
  return EXIT.OK;
}

// `change scope <id> [--add <path> --reason "<why>"]` (change 0358): the
// scope a change's cards declare, what the tree changed outside it, and the
// way to widen it — a path and the reason, on the record.
function changeScopeCmd(args, flags) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change scope requires <id>");
    return EXIT.USAGE;
  }
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return EXIT.USAGE;
  }
  const add = flagString(flags, "add");
  if (add !== undefined) {
    const reason = (flagString(flags, "reason") ?? "").trim();
    if (!add.trim() || !reason) {
      console.error(c.red("error:") + ` change scope --add needs a path and --reason "<why this change writes it>"`);
      return EXIT.USAGE;
    }
    addToScope(changeDir, { path: add.trim(), reason });
    console.log(c.green("added ") + `${add.trim()} to the scope of ${id} — "${reason}" recorded in receipts.json`);
    return EXIT.OK;
  }
  const scope = changeScope(changeDir);
  console.log(c.bold(`Scope of ${id}`) + c.gray(" — the cards' Files: lines, and what a person added"));
  if (!scope.declared) console.log(c.yellow("  no declared scope — no card carries a Files: line, so nothing is checked (write `Files: <paths>` under each task)"));
  for (const e of scope.entries) console.log(`  ${e}`);
  for (const a of scope.added) console.log(`  ${a.path}` + c.gray(` — added: ${a.reason}`));
  const { outside, others } = outsideScope(projectRoot, id, changedFiles(projectRoot, { untracked: true }).files);
  if (scope.declared) {
    console.log("");
    if (outside.length === 0) console.log(c.green("ok") + " every changed file is inside the scope");
    for (const f of outside) console.log(c.yellow("outside ") + f);
    if (others.length) console.log(c.gray(`  ${others.length} changed file${others.length === 1 ? " belongs" : "s belong"} to another open change's cards`));
    if (outside.length) console.log(c.gray("  add one with its reason: ") + c.cyan(`doctrina change scope ${id} --add <path> --reason "<why this change writes it>"`));
  }
  return EXIT.OK;
}

// `change approve <id>` (change 0366): a person's approval of the plan of a
// change that touches a high-risk capability. It shows what is approved —
// the cards, the scope, the deltas' ops — and records the plan's
// fingerprint. Off a terminal it refuses, and the guard hook denies it when
// the agent runs it.
function changeApprove(args) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change approve requires <id>");
    return EXIT.USAGE;
  }
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return EXIT.USAGE;
  }
  const state = approvalState(projectRoot, changeDir);
  if (!state.needed) {
    console.log(c.gray(`${id} touches no capability declared **Risk:** high — nothing to approve`));
    return EXIT.OK;
  }
  if (!isInteractive()) {
    console.error(c.red("error:") + ` change approve records a person's approval and runs only in an interactive terminal — nothing was recorded`);
    console.error(c.gray("hint: ") + `an agent that hit this stops and tells the person: ${id} touches ${state.capabilities.join(", ")} (Risk: high); they read the plan and run \`doctrina change approve ${id}\` themselves`);
    return EXIT.PRECONDITION;
  }
  console.log(c.bold(`Plan of ${id}`) + c.gray(` — touches ${state.capabilities.join(", ")} (Risk: high)`));
  const tasks = path.join(changeDir, "tasks.md");
  if (isFile(tasks)) for (const l of read(tasks).split(/\r?\n/).filter((x) => /^\s*(?:[-*+]\s+\[|Files:|Verify:|After:)/.test(x.trim()) || /^\s*[-*+]\s+\[/.test(x))) console.log(`  ${l}`);
  for (const a of changeScope(changeDir).added) console.log(`  scope + ${a.path} — ${a.reason}`);
  for (const cap of state.capabilities) {
    const d = path.join(changeDir, "specs", cap, "delta.md");
    if (isFile(d)) for (const op of extractOps(read(d))) console.log(c.gray(`  ${cap}: ${op.verb} `) + String(op.value ?? op.n ?? "").slice(0, 120));
  }
  recordApproval(changeDir);
  console.log(c.green("approved ") + `the plan of ${id} as it stands — a change to its cards, scope or deltas makes the approval fall`);
  return EXIT.OK;
}

async function changeTick(args, flags) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change tick requires <id> [ordinals... | --all]");
    return 2;
  }
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return EXIT.USAGE;
  }

  // Unified ordinal space over both files, in reading order: every unchecked
  // `- [ ]` in tasks.md, then in the proposal's ## Verification section.
  const files = [
    { label: "tasks.md", path: path.join(changeDir, "tasks.md"), section: null },
    { label: "proposal.md ## Verification", path: path.join(changeDir, "proposal.md"), section: "Verification" },
  ];
  // STABLE ordinals (change 0104): every box in reading order, checked or
  // not, so a number means the same box on every invocation. The ordinals
  // used to run over the UNCHECKED boxes only, and renumbered after each
  // tick: `tick 1`, `tick 2`, `tick 3`, `tick 4` in four calls ticked task 1,
  // then "Apply the change", "Update index.json" and "acceptance criteria
  // are met" — the closing steps and the proposal's Verification claims —
  // while tasks 2-4 stayed open. A box is a claim; the number that names
  // it cannot move.
  const boxes = [];
  for (const f of files) {
    if (!isFile(f.path)) continue;
    // One box grammar, from the document model (change 0067).
    for (const box of parseChecklist(read(f.path), { section: f.section })) {
      boxes.push({ file: f, lineIndex: box.line, text: box.text, placeholder: box.placeholder, checked: box.checked });
    }
  }
  const open = boxes.filter((b) => !b.checked);

  if (open.length === 0) {
    console.log(c.green("ok") + " no unchecked boxes in tasks.md or the proposal's ## Verification");
    return 0;
  }

  const all = flagBool(flags, "all", false);
  const rawOrdinals = args.slice(1);
  const isPlaceholder = (box) => box.placeholder;
  const forClose = (/** @type {any} */ b) => !b.checked && b.file.section && attestingGate(projectRoot, b.text);
  // The box no check can attest while no gate is declared (change 0334).
  const noGateBox = (/** @type {any} */ b) => b.file.section && /^Automated checks pass\b/i.test(b.text) && !isFile(path.join(projectRoot, ".doctrina", "verify.json"));
  if (!all && rawOrdinals.length === 0 && open.every(forClose)) {
    const ns = open.map((b) => boxes.indexOf(b) + 1);
    console.log(c.green("ok") + ` no unchecked boxes left for you — box${ns.length === 1 ? "" : "es"} ${ns.join(", ")} ${ns.length === 1 ? "is" : "are"} left for \`doctrina close ${id}\`, which ticks ${ns.length === 1 ? "it" : "each"} when its gate passes`);
    return 0;
  }
  if (!all && rawOrdinals.length === 0) {
    console.log(c.bold(`Boxes in ${id}`) + c.gray(` (${open.length} of ${boxes.length} unchecked; numbers are stable — a ticked box keeps its number):`));
    console.log("");
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const label = isPlaceholder(b)
        ? c.yellow("(scaffold placeholder — write the real task, or delete the line)")
        : b.text;
      const state = b.checked ? c.green("[x]") : "[ ]";
      const line = `  ${String(i + 1).padStart(3)}. ${state} ${label}  ${c.gray(`[${b.file.label}]`)}` +
        (forClose(b) ? c.gray(` — the close ticks it when ${attestingGate(projectRoot, b.text)} passes`) : "") +
        (!b.checked && noGateBox(b) ? c.gray(" — no gate is declared yet: `doctrina verify --init`, and the close ticks it when verify passes") : "");
      console.log(b.checked ? c.gray(line) : line);
    }
    console.log("");
    const sample = open.slice(0, 2).map((b) => boxes.indexOf(b) + 1).join(" ");
    console.log(c.gray("tick some: ") + c.cyan(`doctrina change tick ${id} ${sample}`) + c.gray(" · every one a Verify proves: ") + c.cyan(`doctrina change tick ${id} --all`));
    return 0;
  }

  let picked;
  /** @type {number[]} */
  let leftToClose = [];
  /** @type {number[]} */
  let noGate = [];
  if (all) {
    picked = open.map((b) => boxes.indexOf(b) + 1);
    // The boxes the close proves are left for it (change 0307, ADR 0035):
    // --all ticked "Automated checks pass" before verify ever ran. Named by
    // number they still tick — the person says the proof exists.
    leftToClose = picked.filter((n) => boxes[n - 1].file.section && attestingGate(projectRoot, boxes[n - 1].text));
    picked = picked.filter((n) => !leftToClose.includes(n));
    // With no gate declared, "Automated checks pass" names a check that never
    // ran (change 0334, round 6): --all ticked it, and the close then skipped
    // verify and archived on that claim. It is left, with the way to declare
    // the gate; named by number it still ticks — the person says so.
    if (!isFile(path.join(projectRoot, ".doctrina", "verify.json"))) {
      noGate = picked.filter((n) => boxes[n - 1].file.section && /^Automated checks pass\b/i.test(boxes[n - 1].text));
      picked = picked.filter((n) => !noGate.includes(n));
    }
  } else {
    picked = [];
    for (const raw of rawOrdinals) {
      const n = /^\d+$/.test(raw) ? Number(raw) : NaN;
      if (!Number.isInteger(n) || n < 1 || n > boxes.length) {
        console.error(c.red("error:") + ` no box "${raw}" (a number 1..${boxes.length} — run \`doctrina change tick ${id}\` to list)`);
        return 2;
      }
      picked.push(n);
    }
  }
  // A box already ticked is a no-op, named: ticking it twice is not a
  // second claim, and refusing would punish the stable numbering.
  const already = picked.filter((n) => boxes[n - 1].checked);
  for (const n of already) console.log(c.gray(`note:  box ${n} is already ticked — left as is`));
  picked = picked.filter((n) => !boxes[n - 1].checked);
  const leftNote = () => {
    for (const n of noGate) console.log(c.yellow("left: ") + `box ${n} "Automated checks pass" — no gate is declared, so no check has run: \`doctrina verify --init\` (in a repository with no code it checks the specs), then the close ticks it when verify passes`);
    if (leftToClose.length === 0) return;
    console.log(c.gray("note: ") + `box${leftToClose.length === 1 ? "" : "es"} ${leftToClose.join(", ")} ${leftToClose.length === 1 ? "is" : "are"} left for \`doctrina close ${id}\`, which ticks ${leftToClose.length === 1 ? "it" : "each"} when ${[...new Set(leftToClose.map((n) => attestingGate(projectRoot, boxes[n - 1].text)))].join(" and ")} pass${leftToClose.length === 1 ? "es" : ""}`);
  };
  if (picked.length === 0) {
    console.log(c.green("ok") + " nothing to tick");
    leftNote();
    return 0;
  }
  // Ticking an empty scaffold placeholder is a meaningless claim — it is how
  // a hollow change games the archive gate. Refuse (all-or-nothing) and name
  // the fix; analyze/close hard-fail on the placeholders regardless.
  const empties = picked.filter((n) => isPlaceholder(boxes[n - 1]));
  if (empties.length > 0) {
    console.error(c.red("error:") + ` box${empties.length === 1 ? "" : "es"} ${empties.join(", ")} ${empties.length === 1 ? "is a" : "are"} scaffold placeholder${empties.length === 1 ? "" : "s"} with no text — nothing was ticked`);
    console.error(c.gray("hint: ") + "write the real task on each line (or delete it), then tick");
    return 2;
  }

  // A task is proven by its card's Verify line (change 0355, ADR 0043): the
  // command runs first, shown before it does, and the box is ticked only
  // when it exits 0. The first failure stops the run; the tasks proven
  // before it are ticked. `Verify: manual — <what was seen>` is recorded as
  // a declaration; a card with no Verify line is ticked on the word of
  // whoever ticks it, and the close counts it as such.
  // A high-risk change waits for a person's approval of its plan (change 0366).
  const unapproved = picked.some((n) => !boxes[n - 1].file.section) ? approvalRefusal(projectRoot, changeDir, id) : null;
  if (unapproved) {
    console.error(c.red("error:") + ` nothing ticked — ${unapproved}`);
    return EXIT.GATE;
  }
  const tasks = taskVerifies(changeDir);
  const fingerprint = picked.some((n) => !boxes[n - 1].file.section && tasks[n - 1]?.verify.kind === "run") ? codeFingerprint(projectRoot) : null;
  const proven = [];
  let failed = false;
  // Set when the run ends on a stop: the "fix it and tick again" hint would
  // contradict it.
  let stoppedHere = false;
  /** @type {number[]} */
  const undeclared = [];
  for (const n of picked) {
    const box = boxes[n - 1];
    const task = box.file.section ? null : tasks[n - 1];
    if (!task) { proven.push(n); continue; }
    // Not before the tasks it waits for (change 0359): `After:` on its card.
    const waits = waitingOn(tasks, task, proven);
    if (waits.length) {
      console.error(c.red("✗ ") + `task ${n} waits for ${waits.map((w) => `task ${w}`).join(", ")} ("After:" on its card) — not ticked; tick ${waits.length === 1 ? "that one" : "those"} first`);
      failed = true;
      stoppedHere = true;
      break;
    }
    const at = new Date().toISOString();
    const v = task.verify;
    // Stopped (change 0356): the task failed STOP_AFTER times in a row.
    // Running it a fourth time is not the agent's call, and neither is
    // ticking it on another command or a declaration (change 0396).
    const stopped = stoppedTasks(changeDir).find((t) => t.task === n);
    if (stopped) {
      console.error(c.red("stopped: ") + `task ${n} failed its Verify ${stopped.failures} times in a row — a person decides what happens next, nothing was run`);
      if (v.kind !== "run" || v.command !== stopped.command) console.error(`  Its Verify line changed since; that does not start the count again.`);
      console.error(c.gray("  the person runs, in a terminal: ") + c.cyan(`doctrina change unblock ${id} --reason "<the decision: a new approach, a smaller task, a changed card>"`));
      failed = true;
      stoppedHere = true;
      break;
    }
    if (v.kind === "manual") {
      if (!v.seen) {
        console.error(c.red("error:") + ` task ${n} says \`Verify: manual\` and not what was seen — write \`Verify: manual — <what you saw, and where>\` on its card; not ticked`);
        failed = true;
        break;
      }
      writeReceipt(projectRoot, changeDir, { task: n, text: task.text, kind: "manual", seen: v.seen, ok: true, at });
      console.log(c.gray(`note:  task ${n} is a declaration, not a run (Verify: manual — ${v.seen.length > 70 ? v.seen.slice(0, 69) + "…" : v.seen})`));
      proven.push(n);
      continue;
    }
    if (v.kind === "none") {
      // Said at the tick, not first at the check (change 0381): a task with
      // no Verify line is ticked on the agent's word.
      undeclared.push(n);
      writeReceipt(projectRoot, changeDir, { task: n, text: task.text, kind: "none", ok: true, at });
      proven.push(n);
      continue;
    }
    console.log(c.cyan("run   ") + `task ${n}: ${v.command}`);
    const bound = v.timeout ?? TICK_TIMEOUT;
    const r = await runVerify(v.command, projectRoot, { sink: process.stdout, timeoutMs: bound * 1000 });
    const ok = r.exit === 0 && !r.timedOut;
    const level = levelOf(/** @type {Record<string, string>} */ (cardFields(task.details)));
    writeReceipt(projectRoot, changeDir, { task: n, text: task.text, kind: "run", command: v.command, ok, exit: r.exit, timedOut: r.timedOut, durationMs: r.durationMs, fingerprint, at, ...(level ? { level } : {}) }, { output: r.output });
    if (ok) {
      console.log(c.green("✓ ") + `task ${n} — its Verify passed in ${(r.durationMs / 1000).toFixed(1)}s; receipt recorded`);
      proven.push(n);
      continue;
    }
    console.error(c.red("✗ ") + `task ${n} — ` + (r.timedOut
      ? `HANG: its Verify was still running after ${bound}s; its process tree was killed (a test that leaves a server, socket or timer open keeps it alive — close it, or raise \`Timeout: <seconds>\` on the card)`
      : `its Verify exited ${r.exit ?? "without starting"}`) + `; not ticked`);
    const after = readReceipts(changeDir)[String(n)];
    // Logged for the recurring-failure count (change 0367): what the run said.
    recordFailure(projectRoot, { source: "tick", change: id, text: after?.attempts?.at(-1)?.tail || (r.timedOut ? "hang" : `exit ${r.exit}`) });
    const failures = after?.failures ?? 1;
    if (failures >= 2) {
      console.error(c.yellow(failures >= STOP_AFTER ? "stopped: " : "again: ") + `task ${n} failed ${new Set((after?.attempts ?? []).map((a) => a.command)).size > 1 ? "its Verify" : "the same Verify"} ${failures} times in a row:`);
      for (const a of after?.attempts ?? []) console.error(c.gray(`  ${a.at.slice(11, 19)}  `) + (a.timedOut ? "HANG" : `exit ${a.exit}`) + (a.tail ? c.gray(` — ${a.tail}`) : ""));
      if (failures >= STOP_AFTER) {
        stoppedHere = true;
        console.error(`  The change stops here: \`change tick\` and \`close\` refuse this task until a person records a decision, in a terminal:`);
        console.error("  " + c.cyan(`doctrina change unblock ${id} --reason "<the decision: a new approach, a smaller task, a changed card>"`));
      } else {
        console.error(`  Change the approach before the next try — the same fix will fail the same way; a third failure stops the change until a person decides.`);
        // One level up, once (change 0370): at the second failure only.
        const lvl = levelOf(/** @type {Record<string, string>} */ (cardFields(task.details)));
        const up = levelUp(lvl);
        if (failures === 2 && up) {
          const model = modelFor(projectRoot, up);
          console.error(`  Consider one level up: \`Level: ${up}\` on the card${model ? ` (${model})` : ""} — a stronger model for the third try.`);
        }
      }
    }
    failed = true;
    break;
  }
  if (undeclared.length > 0) {
    console.log(c.yellow("note: ") + `task${undeclared.length === 1 ? "" : "s"} ${undeclared.join(", ")} ${undeclared.length === 1 ? "has" : "have"} no Verify line — ticked on your word, not on a run; the close names ${undeclared.length === 1 ? "it" : "them"} to the person. Give the card \`Verify: <command>\` (or \`Verify: manual — <what was seen>\`) to make the tick a proof`);
  }
  if (failed) {
    const rest = picked.slice(proven.length + 1);
    if (rest.length) console.error(c.gray(`left:  box${rest.length === 1 ? "" : "es"} ${rest.join(", ")} — the run stops at the first failure`));
    if (!stoppedHere) console.error(c.gray("hint: ") + `fix what the output names, then \`doctrina change tick ${id} ${picked[proven.length]}\` again (it runs the Verify again)`);
  }
  picked = proven;
  if (picked.length === 0) return failed ? EXIT.GATE : 0;

  // Group edits per file so each file is read/written once.
  const byPath = new Map();
  for (const n of picked) {
    const box = boxes[n - 1];
    if (!byPath.has(box.file.path)) byPath.set(box.file.path, []);
    byPath.get(box.file.path).push(box);
  }
  for (const [filePath, hits] of byPath) {
    const before = read(filePath);
    const lines = before.split(/\r?\n/);
    for (const box of hits) {
      lines[box.lineIndex] = lines[box.lineIndex].replace(/\[ \]/, "[x]");
    }
    write(filePath, withEol(lines.join("\n"), eolOf(before)), { force: true });
  }
  console.log(c.green("ticked ") + `${picked.length} box${picked.length === 1 ? "" : "es"} in ${byPath.size} file${byPath.size === 1 ? "" : "s"}`);
  // A Verification box is a claim that something was proven; --all ticked
  // "Automated checks pass" before verify ran, in silence (change 0302).
  leftNote();
  const claims = picked.filter((n) => boxes[n - 1].file.section);
  if (claims.length > 0) {
    console.log(c.yellow("note: ") + `${claims.length} of them ${claims.length === 1 ? "is a Verification claim" : "are Verification claims"} — each says something was proven: run what ${claims.length === 1 ? "it names" : "they name"} (\`doctrina verify\`, \`doctrina coverage\`) if you have not; \`doctrina close ${id}\` runs them again before it archives`);
  }
  return failed ? EXIT.GATE : 0;
}

function changeArchive(args, flags) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change archive requires <id>");
    return 2;
  }
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return EXIT.USAGE;
  }

  // Verification gate. "Done" is a claim until it is checked. Archiving is
  // the act of declaring a change finished, so it must refuse while any
  // task or any declared verification item is
  // still unchecked. This is the difference between "boxes marked" and
  // "verification passed" the framework was faulted for collapsing.
  // Preconditions from the shared map (C6): structure AND verification.
  // Reaching archive directly used to skip the structural check that the
  // `close` path always ran first, so the same state was guarded
  // differently depending on the route taken. --force is the escape hatch
  // for both, and records the gap.
  const archiveGate = enforceTransition(projectRoot, id, changeDir, "archive", flags);
  if (!archiveGate.ok) return 1;

  const date = today();
  const archiveName = `${date}-${id}`;
  const archiveDir = path.join(projectRoot, ".doctrina", "changes", "archive", archiveName);
  if (exists(archiveDir)) {
    console.error(c.red("error:") + ` archive target already exists: ${relPath(projectRoot, archiveDir)}`);
    return 1;
  }

  // Flip the proposal Status before the move. `apply` only flips it when no
  // delta fell back to a manual merge, so a change whose merges were manual
  // (the common case before the ops-block docs) reached the archive still
  // saying "proposed" — the index recorded applied, the file lied. Archiving
  // IS the declaration that the change went in; stamp the file to match.
  const proposalPathLive = path.join(changeDir, "proposal.md");
  if (exists(proposalPathLive)) {
    const txt = read(proposalPathLive);
    const updated = txt.replace(
      /^(-\s+\*\*Status:\*\*)\s+proposed\s*$/m,
      `$1 applied\n- **Applied:** ${date}`,
    );
    if (updated !== txt) {
      write(proposalPathLive, updated, { force: true });
      console.log(c.green("status") + " proposal.md → applied (stamped at archive)");
    }
  }

  move(changeDir, archiveDir);
  console.log(c.green("archived") + ` ${relPath(projectRoot, archiveDir)}`);
  // The move happened, so a waved-through blocker is now part of the
  // history and the ledger says so (change 0096). Recorded here rather than
  // at the gate, so a forced transition that then failed leaves no claim
  // behind it.
  if (archiveGate.forced) {
    recordForcedGap(projectRoot, id, "archive", archiveGate.forced);
  }

  // Collect affected specs from delta files for the index entry
  const deltaFiles = walk(path.join(archiveDir, "specs")).filter((p) => p.endsWith("delta.md"));
  const specsAffected = [];
  let title = id;
  for (const deltaPath of deltaFiles) {
    const text = read(deltaPath);
    const op = parseOperation(text) ?? "MODIFIED";
    const capability = parseCapabilityFromDelta(text, deltaPath);
    if (capability) specsAffected.push({ capability, operation: op });
  }
  // Title from proposal
  const proposal = path.join(archiveDir, "proposal.md");
  if (exists(proposal)) {
    // One owner for the H1's grammar (ADR 0021): the id contains hyphens,
    // and every copy of this parse got that wrong in a different way.
    title = parseChangeTitle(read(proposal)) ?? title;
  }

  // Append a one-line summary to the archive ledger so history stays
  // scannable without opening folders (the archive is out of the default
  // read path; the ledger is the cheap way back in).
  const ledgerFile = appendLedgerLine(projectRoot, archivedLine(id, title, specsAffected, date));
  console.log(c.green("ledger") + ` +1 line in ${relPath(projectRoot, ledgerFile)}`);

  const index = idx.load(projectRoot);
  idx.moveChangeToArchive(index, id, archivedChangeEntry(
    exists(proposal) ? read(proposal) : "",
    { id, archiveName, applied: date, specsAffected, title },
  ));
  idx.touch(index, date);
  idx.save(projectRoot, index);
  console.log(c.green("indexed") + " change archived");
  return 0;
}

// Abandon an open change: delete the folder AND the index entry in one step,
// and record the abandonment in the ledger so the history shows the dead end
// instead of a silent gap. This is the missing inverse of `change new` — the
// review had to delete a stray folder and hand-edit index.json (G6).
async function changeAbandon(args, flags) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change abandon requires <id>");
    return 2;
  }
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return EXIT.USAGE;
  }

  // Consent before destruction (audit item C9). This deletes work with no
  // undo — the ledger line is good practice and is not a substitute for
  // being asked. Off a terminal there is nobody to ask, so `--force` is
  // required: silence is not consent.
  const force = flagBool(flags, "force", false);
  if (!force) {
    const doomed = walk(changeDir);
    console.log(c.yellow("About to delete") + ` ${relPath(projectRoot, changeDir)} — ${doomed.length} file${doomed.length === 1 ? "" : "s"}:`);
    for (const f of doomed.slice(0, 10)) console.log(`    ${c.gray(relPath(changeDir, f))}`);
    if (doomed.length > 10) console.log(c.gray(`    … and ${doomed.length - 10} more`));
    console.log(c.gray("This cannot be undone (the change is deleted, not archived)."));

    if (!isInteractive()) {
      console.error("");
      console.error(c.red("error:") + " refusing to delete without confirmation");
      console.error(c.gray("hint: ") + `re-run with ${c.cyan("--force")} to abandon non-interactively`);
      return EXIT.USAGE;
    }
    const ok = await confirm(`Abandon "${id}"?`, { defaultYes: false, whenNonInteractive: false });
    if (!ok) {
      console.log(c.gray("aborted — nothing was deleted"));
      return EXIT.OK;
    }
  }

  const reason = flagString(flags, "reason") ?? "";
  const date = today();
  // The delivery it belonged to stays on record (third audit, change 0234):
  // the proposal that carried it is deleted, and the delivery's status went
  // back to "no change yet", as if the planner had never decided anything.
  const proposalFile = path.join(changeDir, "proposal.md");
  const delivery = isFile(proposalFile) ? (listHeader(read(proposalFile), "Delivery") ?? "").trim() : "";
  const recorded = delivery ? `${reason ? `${reason} ` : ""}(delivery ${delivery})` : reason;

  remove(changeDir);
  console.log(c.green("removed") + ` ${relPath(projectRoot, changeDir)}`);

  // Ledger line so the abandonment is part of the visible history.
  const ledgerFile = appendLedgerLine(projectRoot, abandonedLine(id, recorded, date));
  console.log(c.green("ledger") + ` +1 line in ${relPath(projectRoot, ledgerFile)}`);
  if (delivery) {
    console.log(c.gray("hint: ") + `it was this repository's part of delivery ${delivery} — from the workspace, re-route the delivery without this repository (\`doctrina delivery route ${delivery} <the others>\`) or open a new change here with \`doctrina work "<title>" --delivery ${delivery}\``);
  }

  // Drop the change entry; rebuild from the tree so nothing drifts.
  const current = idx.load(projectRoot);
  const derived = deriveIndex(projectRoot, current);
  derived.last_updated = date;
  idx.save(projectRoot, derived);
  console.log(c.green("indexed") + ` change "${id}" removed from index.json`);
  return 0;
}

// Give an open change the next free number (change 0242): two branches that
// each opened a change took the same one, and the merge holds both.
function changeRenumber(args) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change renumber requires <id>");
    return 2;
  }
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" is not an open change (${relPath(projectRoot, changeDir)} not found) — an archived change keeps its number`);
    return EXIT.USAGE;
  }
  const { to, rewritten } = renumberChange(projectRoot, id);
  console.log(c.green("renumbered") + ` ${id} → ${to}`);
  if (rewritten.length > 0) console.log(c.gray(`  the id was rewritten in ${rewritten.join(", ")}`));
  const derived = deriveIndex(projectRoot, idx.load(projectRoot));
  derived.last_updated = today();
  idx.save(projectRoot, derived);
  console.log(c.green("indexed") + ` change "${to}" in index.json`);
  console.log(c.gray("next: ") + `name ${to} wherever the old number was written outside the change — a commit message, a branch, a task card already handed out`);
  return 0;
}

// The per-delta preview: what applying this delta would do to its target.
// ADDED reports the body it would write, REMOVED the spec it would delete,
// MODIFIED a line diff against the current spec.
//
// `change check --verbose` prints this after its ops dry-run. It was also
// the whole of `change diff`, until that alias was retired (changes 0049,
// 0175) — the one renderer is what made the merge honest. Returns the number of
// deltas it could not read.
export function printDeltaPreview(projectRoot, changeDir, deltaFiles) {
  let errors = 0;
  for (const deltaPath of deltaFiles) {
    const rel = relPath(changeDir, deltaPath);
    const text = read(deltaPath);
    const op = parseOperation(text);
    const capability = parseCapabilityFromDelta(text, deltaPath);
    if (!op || !capability) {
      console.error(c.red("error:") + ` cannot parse Operation or capability in ${rel}`);
      errors += 1;
      continue;
    }
    const targetPath = path.join(projectRoot, ".doctrina", "specs", capability, "spec.md");
    const targetRel = relPath(projectRoot, targetPath);
    const body = extractDeltaBody(text);
    const bodyLines = body.split("\n").filter((l, i, a) => !(i === a.length - 1 && l === "")).length;

    console.log("");
    if (op === "ADDED") {
      const conflict = exists(targetPath) ? c.red(" (conflict: target already exists)") : "";
      console.log(c.green(`ADDED`) + ` ${targetRel} (+${bodyLines} lines)${conflict}`);
    } else if (op === "REMOVED") {
      if (!exists(targetPath)) {
        console.log(c.yellow("REMOVED") + ` ${targetRel} (target already missing)`);
      } else {
        console.log(c.red("REMOVED") + ` ${targetRel} (-${lineCount(targetPath)} lines)`);
      }
    } else {
      if (!exists(targetPath)) {
        console.error(c.red("error:") + ` MODIFIED delta targets missing spec ${targetRel}`);
        errors += 1;
        continue;
      }
      console.log(c.yellow("MODIFIED") + ` ${targetRel}`);
      // A delta with an ops block is previewed as the spec it produces (change
      // 0228): the ops run in memory, as apply runs them, and the diff is the
      // spec before against the spec after. Diffing the spec against the
      // delta FILE printed every line of the spec as a '-' — three hundred
      // lines of noise around the four that change.
      const ops = extractOps(text);
      if (ops.length > 0) {
        const current = read(targetPath);
        const after = applyOps(current, ops);
        if (after.errors.length > 0) {
          for (const e of after.errors) console.error(c.red("error:") + ` ${rel}: ${e}`);
          errors += 1;
          continue;
        }
        console.log(formatUnified(diffLines(current, after.text), {
          aLabel: targetRel,
          bLabel: `${targetRel} (after apply)`,
        }));
        continue;
      }
      console.log(c.gray("note: the delta body is a fragment to merge — '-' lines are current"));
      console.log(c.gray("      spec content absent from the delta, not necessarily removals."));
      const out = formatUnified(diffLines(read(targetPath), body), {
        aLabel: targetRel,
        bLabel: relPath(projectRoot, deltaPath),
      });
      console.log(out);
    }
  }
  return errors;
}

function extractDeltaBody(text) {
  // The delta separates headers from the spec body with a `---` line.
  const idxSep = text.indexOf("\n---\n");
  if (idxSep < 0) return text;
  return text.slice(idxSep + 5).replace(/^\n+/, "");
}


// The smells `after` has that `before` does not, matched by rule, token and
// the line's own text — line numbers shift when a delta inserts a line.
function newSmells(before, after, projectRoot) {
  const key = (/** @type {string} */ text, /** @type {{ line: number, rule: string, token: string }} */ sm) =>
    `${sm.rule}|${sm.token.toLowerCase()}|${text.split("\n")[sm.line - 1] ?? ""}`;
  const seen = new Map();
  for (const sm of scanText(before, projectRoot)) seen.set(key(before, sm), (seen.get(key(before, sm)) ?? 0) + 1);
  const out = [];
  for (const sm of scanText(after, projectRoot)) {
    const k = key(after, sm);
    if ((seen.get(k) ?? 0) > 0) seen.set(k, seen.get(k) - 1);
    else out.push(sm);
  }
  return out;
}

export const help = `
Usage: doctrina change <subcommand> [args]

Subcommands:
  new <id> "<title>"     Open a new change proposal at .doctrina/changes/<id>/
                         (--chore / --no-spec: a spec-less change for infra /
                         docs / build that still gets a proposal + ledger;
                         --design: also scaffold design.md, opt-in)
  apply <id...>          Apply spec deltas: ADDED writes the full body (it
                         also REPLACES a target that is still the untouched
                         \`spec new\` scaffold — the canonical new-capability
                         flow; real content refuses), REMOVED deletes,
                         MODIFIED with an \`\`\`ops block is applied mechanically
                         (set-header / bump-version / set-criterion / ...),
                         MODIFIED without one prints a manual-merge pointer.
                         On any spec write the index is rebuilt from the tree.
  archive <id...>        Move the change to .doctrina/changes/archive/YYYY-MM-DD-<id>/
  check <id...>          Pre-close dry-run, read-only: the structural
                         checks + every ops block executed in memory against
                         its target + the archive gate preview + an advisory
                         list of accepted ADRs citing the touched capabilities.
                         Everything close would refuse, listed BEFORE it runs.
                         --verbose also prints each delta as it would land.
  approve <id>           A person's approval of the plan of a change that
                         touches a capability declared Risk: high: it shows
                         the cards, scope and deltas and fixes their
                         fingerprint; a later change to the plan makes it
                         fall. Runs only in an interactive terminal.
  scope <id> [--add <path> --reason "<why>"]
                         The change's scope — its cards' Files: lines — and
                         the changed files outside it; --add widens it with
                         a reason on the record. The close warns on writes
                         outside it (config "scope": "block" refuses).
  tick <id> [n... |--all]  List the unchecked boxes (tasks.md + proposal
                         ## Verification) with ordinals; tick the given ones,
                         or every one with --all. No args = list only. A
                         task whose card says Verify: <command> is ticked
                         only when that command passes (ADR 0043); the same
                         Verify failing 3 times in a row stops the change.
  unblock <id> [n] --reason "<decision>"
                         A person's decision on a task stopped after 3
                         failures of its Verify: recorded in receipts.json,
                         and the count starts again. Runs only in an
                         interactive terminal — an agent cannot unblock itself.
  abandon <id>           Delete an open change folder and its index entry, and
                         record the abandonment in the ledger ([--reason "..."]).
  renumber <id>          Give an open change the next free number: the folder
                         moves and the id is rewritten in its own files. For
                         the merge that brought together two changes opened
                         on two branches under one number — \`validate\` names it.
  delta <id> <capability> [--requirement "<section>: <text>"] [--criterion "<text>"]
        [--property "<text>"] [--replace-requirement "<section> <n>: <text>"]
        [--extend-requirement "<section> <n>: <text>"]
        [--replace-criterion "<n>: <text>"] [--cite-criterion "<n>: <path>"]
        [--append-header "<Name>: <text>"] [--append-section "<Heading>: <text>"]
        [--replace-section "<Heading>: <text>"] [--bump major|minor|patch] [--op "<op line>" | <op line>]
                         Write ops into the change's MODIFIED delta for the
                         capability — created from the template when absent —
                         parsed by the grammar apply reads and dry-run against
                         the spec first: nothing is written unless the whole
                         block applies. --requirement, --criterion and --op
                         repeat, one op each, in order; a second --bump
                         replaces the first. Each EARS section has its
                         shape: "event: When <trigger>, the system shall
                         …", "unwanted: The system shall not …" (pt: "Quando
                         …, o sistema deve …", "O sistema não deve …"). --property writes a criterion
                         marked [property]: a claim about every input, which
                         coverage counts only when the test it cites is
                         property-based (\`doctrina coverage --properties\`
                         lists the requirements that read as one).
                         A replace prints the line it takes out, and warns
                         when the new text shares almost no words with it —
                         a wrong number swaps one requirement for another.
                         --cite-criterion "<n>: <path>" marks criterion n
                         [verified] and appends its proof without retyping
                         it; --append-header "<Name>: <text>" adds to a
                         header instead of rewriting it, and creates it
                         when absent: a Source path joins the list, a
                         clause joins Implementation's note (a new state
                         is --op "set-header Implementation: <state> — …").
                         --extend-requirement "<section> <n>: <text>" adds
                         to the end of a requirement (a route to a list)
                         without retyping it.
                         --append-section / --replace-section "<Heading>:
                         <text>" write a prose section (Purpose, Out of
                         scope, Maturity): append adds a line, replace
                         swaps the body and prints what it took out.
  fill <id> [--what "<text>"] [--scope "<text>"] [--task "<text>"] [--affects "<caps>"]
                         Write the proposal's What and Scope boundaries (each
                         value one bullet, "- " added) and the tasks
                         without editing markdown: an unwritten
                         section's placeholder is replaced, a written one
                         gains the lines; each --task (repeatable) replaces
                         an empty scaffold box, then is appended; the card's
                         lines follow a bar: --task "the endpoint | Files:
                         src/x.js | Verify: npm test". --affects sets the
                         proposal's Affects specs header whole, e.g.
                         --affects "billing, auth".
  card <id> [<n>]        Print task <n> (default: the next open one) as a
                         self-contained card for an executor: the task and the
                         lines indented under it (Files:, Requirement:, Verify:),
                         the change's Why, the spec cut to the task, and the
                         tick command. Exit 0 with a note when every task is done.

apply / archive / check accept multiple ids (batch close of a backlog); the
exit code is the worst per-id result.

A MODIFIED delta may carry a fenced operations block that \`apply\` executes:
  \`\`\`ops
  set-header Implementation: verified — durable adapter (\`src/db.ts\`)
  set-header Source: \`src/billing/**\`     (added when the spec has none)
  bump-version minor
  set-criterion 1: verified
  append-criterion [verified] new signal — verified by \`test/x.test.ts\`
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
  extend-requirement ubiquitous 3: \`/v1/export\`
  replace-criterion 3: [unverified] the signal, reworded in place
  cite-criterion 2: \`test/x.test.ts\`
  append-header Implementation: refunds since 0.4 (\`src/refund.ts\`)
  append-section Out of scope: - refunds to a card
  replace-section Purpose: Takes payments and refunds them.
  remove-requirement state 1: superseded by event 3
  remove-criterion 4: proven by criterion 2 since 0.9
  \`\`\`
append-* ops resolve numbering/position at apply time, so concurrent open
changes appending to the same spec cannot collide. \`change delta\` writes
these lines for you: --requirement / --criterion append, and
--replace-requirement "<section> <n>: <text>" / --replace-criterion
"<n>: <text>" rewrite one in place, keeping its number.

Options:
  --force                Overwrite existing files (where applicable)
  --chore, --no-spec     With new, open a spec-less chore change
  --design               With new, also scaffold design.md (opt-in)
  --reason "<text>"      With abandon, the reason recorded in the ledger
`;

// Re-export parsers so scan.js (index rebuild) can reuse them, and the
// scaffold so `work` can open a change without duplicating the logic.
export { parseOperation, parseCapabilityFromDelta, isUntouchedScaffold } from "../lib/doc-model.js";
export { changeNew } from "../lib/change-ops.js";
