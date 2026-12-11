// @ts-check
import { parseChecklist, getSection, getHeader, parseChangeTitle } from "../lib/doc-model.js";
import path from "node:path";
import process from "node:process";
import { exists, isDir, isFile, lineCount, mkdirp, move, read, relPath, remove, walk, write } from "../lib/fs-ops.js";
import { diffLines, formatUnified } from "../lib/diff.js";
import { locateTemplatesDir, loadTemplateTree, materialiseEntry } from "../lib/templates.js";
import * as idx from "../lib/index-json.js";
import { archivedChangeEntry, deriveIndex } from "../lib/scan.js";
import { extractOps, applyOps } from "../lib/spec-ops.js";
import { printAdrCheckpoint } from "../lib/adr-guard.js";
import { GATES, TRANSITIONS, checkTransition, recordForcedGap } from "../lib/gates.js";
import { today } from "../lib/dates.js";
import { flagBool, flagString } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { appendLedgerLine, archivedLine, abandonedLine } from "../lib/ledger.js";
import { suggest } from "../lib/suggest.js";
import { confirm, isInteractive } from "../lib/prompt.js";
import { EXIT } from "../lib/exit-codes.js";
import { ensureDoctrinaProject, refuseChangeRef } from "../lib/project.js";
import { parseOperation, parseCapabilityFromDelta, isUntouchedScaffold } from "../lib/doc-model.js";
import { changeNew } from "../lib/change-ops.js";
import { spawnSync } from "node:child_process";
import { setHeader } from "../lib/doc-model.js";
import { ask } from "../lib/prompt.js";
import { readFindings, waiveFinding } from "../lib/adversary.js";
import { loadModels } from "../lib/models.js";
import {
  ESCALATE_AFTER, HUMAN_GATE_AFTER, liftHumanGate, parseApproval, parseMode, parseScope, parseTasks,
  readState, readyTasks, recordGateFailure, recordGatePass, scopeHash, taskGraphErrors,
} from "../lib/governance.js";

const SUBCOMMANDS = ["new", "apply", "archive", "check", "tick", "abandon", "approve", "next", "unblock", "waive"];

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json", "all", "chore", "design", "force", "no-spec", "verbose"], string: ["reason", "confirm"] };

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
    case "abandon":
      return await changeAbandon(positional.slice(1), flags);
    case "approve":
      return await changeApprove(positional.slice(1), flags);
    case "next":
      return changeNext(positional.slice(1));
    case "unblock":
      return await changeUnblock(positional.slice(1), flags);
    case "waive":
      return await changeWaive(positional.slice(1), flags);
    default:
      console.error(c.red("error:") + ` unknown change subcommand "${sub ?? ""}"`);
      const guess = suggest(sub, SUBCOMMANDS);
      console.error(c.gray("hint: ") + (guess
        ? `did you mean \`doctrina change ${guess}\`?`
        : `available: ${SUBCOMMANDS.join(", ")}`));
      return 2;
  }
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
  if (!force) {
    console.error(c.red("error:") + ` refusing to ${transition} "${id}" — ${blockers.length} blocker${blockers.length === 1 ? "" : "s"}:`);
    for (const b of blockers) console.error(`  - [${b.gate}] ${b.message}`);
    const reruns = [...new Set(blockers.map((b) => GATES[b.gate].rerun(id)))];
    console.error(c.gray("hint: ") + `fix them (${reruns.join(" · ")}), or pass --force to ${transition} anyway (records the gap)`);
    return { ok: false, forced: null };
  }
  console.log(c.yellow("warn:") + ` ${label} "${id}" with ${blockers.length} blocker${blockers.length === 1 ? "" : "s"} (--force):`);
  for (const b of blockers) console.log(c.yellow("  - ") + `[${b.gate}] ${b.message}`);
  return { ok: true, forced: blockers };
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

  // Applying twice is silent corruption. The ops verbs are ADDITIVE —
  // `append-requirement` appends, `bump-version` bumps — so a second pass
  // duplicates every requirement and criterion the delta carries and bumps
  // the version again. `apply` stamps the proposal `applied` on success, so
  // that stamp is the guard. (Found by `close` re-running apply on an
  // already-applied change and doubling 15 requirements on this repo.)
  const proposalPath = path.join(changeDir, "proposal.md");
  const alreadyApplied = isFile(proposalPath)
    && (getHeader(read(proposalPath), "Status") ?? "").trim().toLowerCase() === "applied";
  if (alreadyApplied && !flagBool(flags, "force", false)) {
    console.log(c.gray("skip ") + `change "${id}" is already applied — nothing to do`);
    console.log(c.gray("The ops verbs are additive: applying twice duplicates every"));
    console.log(c.gray("requirement this delta carries. Re-apply anyway with --force"));
    console.log(c.gray("only after reverting the specs to their pre-apply state."));
    return 0;
  }

  // Gate parity (C6). `apply` used to mutate specs with no preconditions,
  // so `analyze` could exit 1 on a change and `apply` would write it anyway
  // and exit 0 — through the very analyze → apply path the docs prescribe.
  // The preconditions now come from the shared map, so what guards a
  // transition does not depend on which command drove it. Asked AFTER the
  // already-applied skip: the structure gate is a pre-apply question, and
  // on an applied change it refused the resumed close its own stop message
  // recommended (an ADDED target "has real content" — the apply's own).
  const applyGate = enforceTransition(projectRoot, id, changeDir, "apply", flags);
  if (!applyGate.ok) return 1;

  const deltaFiles = walk(path.join(changeDir, "specs")).filter((p) => p.endsWith("delta.md"));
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
      const ops = extractOps(text);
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
          write(targetPath, result.text, { force: true });
          writes += 1;
          console.log(c.green("applied[MODIFIED]") + ` ${relPath(projectRoot, targetPath)} (${result.applied.length} op${result.applied.length === 1 ? "" : "s"})`);
          for (const s of result.applied) console.log(c.gray(`    · ${s}`));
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
    console.log(`Resolve manual merges, then run ${c.cyan(`doctrina change archive ${id}`)}.`);
  } else if (errors === 0) {
    console.log(`Next: ${c.cyan(`doctrina change archive ${id}`)}.`);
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
  const archiveGate = checkTransition(projectRoot, changeDir, "archive");
  if (archiveGate.ok) {
    console.log(c.green("✓ ") + `archive gate clear (${archiveGate.gates.join(" + ")})`);
  } else {
    failures += 1;
    for (const b of archiveGate.blockers) console.log(c.red("✗ ") + `[${b.gate}] ${b.message}`);
    console.log(c.gray("    check them off as they land, or in bulk: ") + c.cyan(`doctrina change tick ${id} --all`));
  }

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
function changeTick(args, flags) {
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
  if (!all && rawOrdinals.length === 0) {
    console.log(c.bold(`Boxes in ${id}`) + c.gray(` (${open.length} of ${boxes.length} unchecked; numbers are stable — a ticked box keeps its number):`));
    console.log("");
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const label = isPlaceholder(b)
        ? c.yellow("(scaffold placeholder — write the real task, or delete the line)")
        : b.text;
      const state = b.checked ? c.green("[x]") : "[ ]";
      const line = `  ${String(i + 1).padStart(3)}. ${state} ${label}  ${c.gray(`[${b.file.label}]`)}`;
      console.log(b.checked ? c.gray(line) : line);
    }
    console.log("");
    const sample = open.slice(0, 2).map((b) => boxes.indexOf(b) + 1).join(" ");
    console.log(c.gray("tick some: ") + c.cyan(`doctrina change tick ${id} ${sample}`) + c.gray(" · all: ") + c.cyan(`doctrina change tick ${id} --all`));
    return 0;
  }

  let picked;
  if (all) {
    picked = open.map((b) => boxes.indexOf(b) + 1);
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
  if (picked.length === 0) {
    console.log(c.green("ok") + " nothing to tick");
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

  // Each task may name its own gate (change 0200). The box is a claim that
  // the step is done; the gate is the proof, so it runs BEFORE the tick and a
  // failure leaves every box as it was. Failures are counted per task in
  // state.json: past ESCALATE_AFTER the agent is told to change approach,
  // and at HUMAN_GATE_AFTER the change stops until a human lifts it.
  const tasksFile = files[0].path;
  const tasks = isFile(tasksFile) ? parseTasks(read(tasksFile)) : [];
  const pickedTasks = picked.filter((n) => boxes[n - 1].file === files[0]).map((n) => tasks[n - 1]).filter(Boolean);
  if (pickedTasks.length > 0) {
    const state = readState(changeDir);
    if (state.human_gate) {
      console.error(c.red("error:") + ` ${id} is stopped for a human: ${state.human_gate.reason} (task ${state.human_gate.task}) — nothing was ticked`);
      console.error(c.gray("hint: ") + `a human runs \`doctrina change unblock ${id} --reason "<why>"\``);
      return EXIT.GATE;
    }
    for (const task of pickedTasks) {
      const gate = task.attrs.gate;
      if (!gate) continue;
      const key = task.id ?? `#${task.ordinal}`;
      console.log(c.gray(`gate  ${key}: ${gate}`));
      const r = spawnSync(gate, { cwd: projectRoot, shell: true, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
      if (r.status === 0) {
        recordGatePass(changeDir, key, gate);
        continue;
      }
      const tail = `${r.stdout ?? ""}${r.stderr ?? ""}`.trimEnd().split(/\r?\n/).slice(-10);
      for (const l of tail) console.error(c.gray(`  │ ${l}`));
      const { count, escalate, humanGate } = recordGateFailure(changeDir, key, gate, r.status ?? -1);
      console.error(c.red("error:") + ` the gate of ${key} failed (exit ${r.status}, failure ${count}) — nothing was ticked`);
      if (humanGate) {
        console.error(c.red("stop:") + ` ${HUMAN_GATE_AFTER} failures of the same gate — ${id} now waits for a human (\`doctrina change unblock ${id} --reason "<why>"\`)`);
      } else if (escalate) {
        console.error(c.yellow("escalate:") + ` ${count} failures of the same gate — change the approach (re-read the covered criteria, use a stronger model tier, or split the task) before another attempt`);
      }
      return EXIT.GATE;
    }
  }

  // Group edits per file so each file is read/written once.
  const byPath = new Map();
  for (const n of picked) {
    const box = boxes[n - 1];
    if (!byPath.has(box.file.path)) byPath.set(box.file.path, []);
    byPath.get(box.file.path).push(box);
  }
  for (const [filePath, hits] of byPath) {
    const lines = read(filePath).split(/\r?\n/);
    for (const box of hits) {
      lines[box.lineIndex] = lines[box.lineIndex].replace(/\[ \]/, "[x]");
    }
    write(filePath, lines.join("\n"), { force: true });
  }
  console.log(c.green("ticked ") + `${picked.length} box${picked.length === 1 ? "" : "es"} in ${byPath.size} file${byPath.size === 1 ? "" : "s"}`);
  return 0;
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

  remove(changeDir);
  console.log(c.green("removed") + ` ${relPath(projectRoot, changeDir)}`);

  // Ledger line so the abandonment is part of the visible history.
  const ledgerFile = appendLedgerLine(projectRoot, abandonedLine(id, reason, date));
  console.log(c.green("ledger") + ` +1 line in ${relPath(projectRoot, ledgerFile)}`);

  // Drop the change entry; rebuild from the tree so nothing drifts.
  const current = idx.load(projectRoot);
  const derived = deriveIndex(projectRoot, current);
  derived.last_updated = date;
  idx.save(projectRoot, derived);
  console.log(c.green("indexed") + ` change "${id}" removed from index.json`);
  return 0;
}

// A human act (change 0200): approving a scope, lifting a human gate. The
// change id typed back is the consent — at a terminal it is asked for, off
// one it must be passed as `--confirm <id>`. An agent that runs these is
// impersonating the operator; the guard hook (`doctrina guard hook`) refuses
// the call before it reaches the CLI.
const HUMAN_ACTS = { approved: "approving a scope", unblocked: "lifting a human gate", waived: "waiving an adversary finding" };

async function humanConsent(id, flags, act) {
  const given = flagString(flags, "confirm");
  if (given !== undefined) {
    if (given === id) return true;
    console.error(c.red("error:") + ` --confirm must repeat the change id exactly ("${id}") — nothing was ${act}`);
    return false;
  }
  if (!isInteractive()) {
    console.error(c.red("error:") + ` ${HUMAN_ACTS[act] ?? act} is a human act — run it in a terminal, or pass --confirm ${id}`);
    return null;
  }
  const typed = await ask(`Type the change id to confirm (${id}):`);
  if (typed === id) return true;
  console.log(c.gray(`aborted — nothing was ${act}`));
  return false;
}

function openChange(id) {
  const refused = refuseChangeRef(id);
  if (refused !== null) return { code: refused };
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return { code: EXIT.USAGE };
  }
  return { projectRoot, changeDir, code: null };
}

async function changeApprove(args, flags) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change approve requires <id>");
    return EXIT.USAGE;
  }
  const { projectRoot, changeDir, code } = openChange(id);
  if (code !== null) return code;
  const proposalPath = path.join(changeDir, "proposal.md");
  const text = read(proposalPath);
  const { mode, error } = parseMode(text);
  const scope = parseScope(text);
  if (error || scope.errors.length) {
    for (const e of [error, ...scope.errors].filter(Boolean)) console.error(c.red("error:") + ` ${e}`);
    return EXIT.GATE;
  }
  if (!scope.declared) {
    console.error(c.red("error:") + ` ${id} declares no ## Scope — there is nothing to approve`);
    console.error(c.gray("hint: ") + "add `## Scope` with `- write: <globs>`, `- commands: <cmds>`, `- expires: YYYY-MM-DD`");
    return EXIT.PRECONDITION;
  }
  const hash = scopeHash(mode, scope);
  console.log(c.bold(`Scope of ${id}`) + c.gray(` (mode ${mode}, fingerprint ${hash})`));
  console.log(`  write:    ${scope.write.join(", ") || c.gray("(anything — no write: line)")}`);
  console.log(`  commands: ${scope.commands.join(", ") || c.gray("(none declared)")}`);
  if (scope.exclude.length) console.log(`  exclude:  ${scope.exclude.join(", ")}`);
  console.log(`  expires:  ${scope.expires ?? c.gray("(never)")}`);
  const prior = parseApproval(text);
  if (prior?.hash === hash) {
    console.log(c.green("ok") + ` already approved on ${prior.date ?? "an unrecorded date"}`);
    return EXIT.OK;
  }
  const ok = await humanConsent(id, flags, "approved");
  if (ok === null) return EXIT.PRECONDITION;
  if (!ok) return flagString(flags, "confirm") !== undefined ? EXIT.USAGE : EXIT.OK;
  const value = `${hash} on ${today()}`;
  let next = setHeader(text, "Scope approved", value);
  if (next === null) {
    const nl = text.includes("\r\n") ? "\r\n" : "\n";
    const lines = text.split(/\r?\n/);
    const at = lines.findIndex((l) => /^-\s+\*\*(Mode|Status):\*\*/.test(l));
    lines.splice(at >= 0 ? at + 1 : 1, 0, `- **Scope approved:** ${value}`);
    next = lines.join(nl);
  }
  write(proposalPath, next, { force: true });
  console.log(c.green("approved") + ` ${relPath(projectRoot, proposalPath)} — Scope approved: ${value}`);
  return EXIT.OK;
}

function changeNext(args) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change next requires <id>");
    return EXIT.USAGE;
  }
  const { projectRoot, changeDir, code } = openChange(id);
  if (code !== null) return code;
  const tasksPath = path.join(changeDir, "tasks.md");
  const tasks = isFile(tasksPath) ? parseTasks(read(tasksPath)) : [];
  const graphErrors = taskGraphErrors(projectRoot, tasks);
  if (graphErrors.length) {
    console.error(c.red("error:") + ` the task graph of ${id} cannot be ordered:`);
    for (const e of graphErrors) console.error(`  - ${e}`);
    return EXIT.GATE;
  }
  const state = readState(changeDir);
  if (state.human_gate) {
    console.log(c.red("stopped") + ` for a human: ${state.human_gate.reason} (task ${state.human_gate.task})`);
    console.log(c.gray("a human runs: ") + c.cyan(`doctrina change unblock ${id} --reason "<why>"`));
    return EXIT.GATE;
  }
  const ready = readyTasks(tasks);
  if (ready.length === 0) {
    const open = tasks.filter((t) => !t.checked).length;
    if (open === 0) {
      console.log(c.green("done") + ` every task of ${id} is ticked — next: ` + c.cyan(`doctrina change check ${id}`) + " then " + c.cyan(`doctrina close ${id}`));
      return EXIT.OK;
    }
    console.log(c.yellow("waiting") + ` ${open} task${open === 1 ? "" : "s"} open, none with every dependency done`);
    return EXIT.GATE;
  }
  const t = ready[0];
  const key = t.id ?? `#${t.ordinal}`;
  console.log(c.bold(`Next in ${id}: `) + `${t.ordinal}. ${t.text}`);
  const facts = [
    ["kind", t.attrs.kind], ["tier", t.attrs.tier],
    // The model the project maps this tier to (change 0204), when it does.
    ["model", t.attrs.tier ? (loadModels(process.cwd()).tiers[t.attrs.tier] ?? null) : null],
    ["gate", t.attrs.gate],
    ["covers", t.attrs.covers.join(", ") || null], ["after", t.attrs.depends.join(", ") || null],
  ].filter(([, v]) => v);
  for (const [k, v] of facts) console.log(`  ${c.gray(k.padEnd(7))}${v}`);
  const failures = state.failures[key];
  if (failures && failures.count >= ESCALATE_AFTER) {
    console.log(c.yellow("escalate:") + ` its gate has failed ${failures.count} times — change the approach before another attempt (stops for a human at ${HUMAN_GATE_AFTER})`);
  } else if (failures) {
    console.log(c.gray(`  its gate failed ${failures.count} time${failures.count === 1 ? "" : "s"} (last exit ${failures.last_exit})`));
  }
  if (t.id) console.log(c.gray("read:  ") + c.cyan(`doctrina context --task ${id}#${t.id}`));
  console.log(c.gray("done:  ") + c.cyan(`doctrina change tick ${id} ${t.ordinal}`) + (t.attrs.gate ? c.gray(" (runs its gate first)") : ""));
  if (ready.length > 1) console.log(c.gray(`also ready: ${ready.slice(1).map((r) => r.id ?? `#${r.ordinal}`).join(", ")}`));
  return EXIT.OK;
}

async function changeUnblock(args, flags) {
  const id = args[0];
  if (!id) {
    console.error(c.red("error:") + " change unblock requires <id>");
    return EXIT.USAGE;
  }
  const reason = flagString(flags, "reason");
  if (!reason || !reason.trim()) {
    console.error(c.red("error:") + ` change unblock needs --reason "<why the work may continue>"`);
    return EXIT.USAGE;
  }
  const { changeDir, code } = openChange(id);
  if (code !== null) return code;
  const state = readState(changeDir);
  if (!state.human_gate) {
    console.log(c.green("ok") + ` ${id} is not stopped for a human`);
    return EXIT.OK;
  }
  console.log(c.bold(`${id} is stopped: `) + `${state.human_gate.reason} (task ${state.human_gate.task}, since ${state.human_gate.since})`);
  const ok = await humanConsent(id, flags, "unblocked");
  if (ok === null) return EXIT.PRECONDITION;
  if (!ok) return flagString(flags, "confirm") !== undefined ? EXIT.USAGE : EXIT.OK;
  liftHumanGate(changeDir, reason.trim());
  console.log(c.green("unblocked") + ` ${id} — the failure count of task ${state.human_gate.task} starts again`);
  return EXIT.OK;
}

// A human waives one adversary finding (change 0202): the finding stays in
// findings.json, marked waived with the reason and the date, and stops
// blocking the close. A re-run of the review keeps the waiver as long as the
// same finding comes back — findings are keyed by fingerprint.
async function changeWaive(args, flags) {
  const [id, findingId] = args;
  if (!id || !findingId) {
    console.error(c.red("error:") + " change waive requires <id> <finding> (the finding id, e.g. A-1f2e3d4c)");
    return EXIT.USAGE;
  }
  const reason = flagString(flags, "reason");
  if (!reason || !reason.trim()) {
    console.error(c.red("error:") + ` change waive needs --reason "<why the finding does not apply>"`);
    return EXIT.USAGE;
  }
  const { changeDir, code } = openChange(id);
  if (code !== null) return code;
  const record = readFindings(changeDir);
  const finding = record.findings.find((f) => f.id === findingId);
  if (!finding) {
    console.error(c.red("error:") + ` ${id} has no adversary finding "${findingId}"` + (record.recorded ? "" : " — no review was recorded"));
    console.error(c.gray("hint: ") + `list them with \`doctrina review --adversary ${id}\``);
    return EXIT.USAGE;
  }
  if (record.waived[findingId]) {
    console.log(c.green("ok") + ` ${findingId} is already waived (${record.waived[findingId].date}: ${record.waived[findingId].reason})`);
    return EXIT.OK;
  }
  console.log(c.bold(`${findingId} `) + `${finding.severity} ${finding.category} — ${finding.message}`);
  const ok = await humanConsent(id, flags, "waived");
  if (ok === null) return EXIT.PRECONDITION;
  if (!ok) return flagString(flags, "confirm") !== undefined ? EXIT.USAGE : EXIT.OK;
  waiveFinding(changeDir, findingId, reason.trim(), today());
  console.log(c.green("waived") + ` ${findingId} — it no longer blocks the close of ${id}`);
  return EXIT.OK;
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
  // The delta separates headers from the spec body with a `---` line. Line
  // endings are normalised first: a CRLF delta (any Windows checkout, and
  // every file `.doctrina/` writes there) has no "\n---\n", and the whole
  // delta — headers, template comment and all — was written as the spec.
  // The template's `<!-- delta body below -->` marker is scaffolding, not
  // spec content, so it does not survive into the target either.
  const lf = text.replace(/\r\n/g, "\n");
  const idxSep = lf.indexOf("\n---\n");
  if (idxSep < 0) return lf;
  return lf.slice(idxSep + 5).replace(/^\s*<!--\s*delta body below\s*-->\s*\n/, "").replace(/^\n+/, "");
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
  tick <id> [n... |--all]  List the unchecked boxes (tasks.md + proposal
                         ## Verification) with ordinals; tick the given ones,
                         or every one with --all. No args = list only.
  abandon <id>           Delete an open change folder and its index entry, and
                         record the abandonment in the ledger ([--reason "..."]).
  next <id>              The next task whose dependencies are done: its kind,
                         tier (and the model .doctrina/models.json maps it
                         to), gate and covered criteria, and the escalation
                         advice when its gate keeps failing.
  approve <id>           A HUMAN approves the proposal's ## Scope: the scope's
                         fingerprint is recorded as "Scope approved:". Asks
                         for the id at a terminal; elsewhere --confirm <id>.
  unblock <id> --reason  A HUMAN lifts the stop the CLI sets after a task's
                         gate failed 3 times in a row (--confirm <id> off a terminal).
  waive <id> <finding> --reason
                         A HUMAN waives one finding of \`doctrina review
                         --adversary <id>\`; it then stops blocking the close
                         (--confirm <id> off a terminal).

Governed execution: a proposal may declare "- **Mode:** plan|apply|bounded"
and a "## Scope" of "- write: <globs>", "- commands: <cmds>",
"- exclude: <globs>", "- expires: YYYY-MM-DD". A task may end in
"{depends: T1; covers: cap-C3; gate: <cmd>; kind: code; tier: t1}";
tick runs that gate first and refuses the tick when it fails.

apply / archive / check accept multiple ids (batch close of a backlog); the
exit code is the worst per-id result.

A MODIFIED delta may carry a fenced operations block that \`apply\` executes:
  \`\`\`ops
  set-header Implementation: verified — durable adapter (\`src/db.ts\`)
  bump-version minor
  set-criterion 1: verified
  append-criterion [unverified] new signal — verified by \`test/x.test.ts\`
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
  \`\`\`
append-* ops resolve numbering/position at apply time, so concurrent open
changes appending to the same spec cannot collide.

Options:
  --force                Overwrite existing files (where applicable)
  --chore, --no-spec     With new, open a spec-less chore change
  --design               With new, also scaffold design.md (opt-in)
  --reason "<text>"      With abandon, the reason recorded in the ledger; with
                         unblock, why the work may continue; with waive, why
                         the finding does not apply
  --confirm <id>         With approve, unblock or waive off a terminal: the change id,
                         typed back as the human's consent
`;

// Re-export parsers so scan.js (index rebuild) can reuse them, and the
// scaffold so `work` can open a change without duplicating the logic.
export { parseOperation, parseCapabilityFromDelta, isUntouchedScaffold } from "../lib/doc-model.js";
export { changeNew } from "../lib/change-ops.js";
