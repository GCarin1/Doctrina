// @ts-check
import path from "node:path";
import process from "node:process";
import { appendFileSync, readdirSync } from "node:fs";
import { exists, isDir, isFile, read } from "../lib/fs-ops.js";
import { flagBool, flagString } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { printAdrCheckpoint, acceptedDecisionCount } from "../lib/adr-guard.js";
import { docsRemedy, checkDocsImpact, checkChangelogImpact, signalSites } from "../lib/docs-impact.js";
import { collectRuntimeFindings } from "../lib/runtime.js";
import { criteriaWritten, derivedImplementations, implementationMismatch, proofTally, summarize } from "../lib/coverage-model.js";
import { specHeader, dependentsOf, deltaCapabilities, changeDeltaOps, listHeader } from "../lib/scan.js";
import { afterApplyRefusals, openQuestions } from "../lib/close-preflight.js";
import { recheckReceipts } from "../lib/task-receipts.js";
import { scopeFindings } from "../lib/task-scope.js";
import { runFindings } from "../lib/adversarial-review.js";
import { exceptionGiven, pendingDecisions, recordException, recordFindingsRun } from "../lib/person-decisions.js";
import { isInteractive } from "../lib/prompt.js";
import { recordFailure } from "../lib/failure-log.js";
import { writeDossier } from "../lib/dossier.js";
import { verifyScope } from "../lib/verify-scope.js";
import { restoreApply, snapshotApply } from "../lib/apply-undo.js";
import { GATES, recordForcedGap, sequence, sequenceLabels, stepRerun, tickAttested } from "../lib/gates.js";
import { EXIT, notADoctrinaProject } from "../lib/exit-codes.js";
import { refuseChangeRef } from "../lib/project.js";
import { unfinishedChanges } from "../lib/snapshot.js";
import * as analyze from "./analyze.js";
import * as change from "./change.js";
import * as verify from "./verify.js";
import * as coverage from "./coverage.js";
import * as trace from "./trace.js";
import * as validate from "./validate.js";
import * as indexRebuild from "./index-rebuild.js";
import { appendLedgerLine, docsGapLine, ledgerPath as ledgerFile } from "../lib/ledger.js";
import * as review from "./review.js";
import { skillCandidates } from "../lib/skill-candidates.js";

// One-command close (review 2026-06-27 passive-user feature #2). The work
// playbook lists the closing sequence — analyze → apply → runtime → verify →
// coverage → trace → archive → validate — and the agent runs it step by step, which is
// exactly where a gate gets skipped. `close` runs the whole sequence in one
// pass, in-process, stopping at the first failure with the exact command to
// rerun, so the agent makes one call and the human approves once. It is a
// driver over the existing commands; it adds no new checks of its own.

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json", "force"], string: ["reason"] };

export async function run(positional, flags) {
  if (positional.length === 0) {
    console.error(c.red("error:") + " close requires a change <id> (e.g. doctrina close 0001-add-login)");
    return 2;
  }
  const projectRoot = process.cwd();
  if (!exists(path.join(projectRoot, ".doctrina"))) {
    throw notADoctrinaProject();
  }

  // Batch close (operator review 2026-07-19 §4.5): each id closes
  // independently, worst exit code wins, so a 9-change implementation lot is
  // one command, not nine.
  let worst = 0;
  for (const id of positional) {
    if (positional.length > 1) {
      console.log("");
      console.log(c.bold(`════ close ${id}`));
    }
    // The reason a close stopped, logged for the recurring-failure count
    // (change 0367): the error and the stop lines it printed, as they print.
    const said = [];
    const err = console.error;
    const log = console.log;
    console.error = (...a) => { said.push(a.map(String).join(" ")); err(...a); };
    console.log = (...a) => { const l = a.map(String).join(" "); if (/close stopped at/.test(l)) said.push(l); log(...a); };
    let code;
    try {
      code = await closeOne(projectRoot, id, flags);
    } finally {
      console.error = err;
      console.log = log;
    }
    if (code !== 0) {
      const reason = said.filter((l) => /error:|close stopped at|^\s+- /.test(l.replace(/\x1b\[[0-9;]*m/g, ""))).slice(0, 4).join(" ");
      recordFailure(projectRoot, { source: "close", change: id, text: reason });
    }
    worst = Math.max(worst, code);
  }
  if (positional.length > 1) {
    console.log("");
    console.log(worst === 0
      ? c.green("ok") + ` all ${positional.length} changes closed`
      : c.red("fail") + " at least one close stopped — see above");
  }
  reportSkills(projectRoot, positional);
  reportUnfinished(projectRoot, positional);
  return worst;
}

// Capture the lesson while it is fresh (operator review §4.7) — the lesson
// THIS close produced (change 0202). The close used to print the whole
// `skill suggest` listing, per id: the same thirteen candidates after every
// close, which a field review of 0.17 named as noise nobody read. Now a
// candidate born from a change just closed gets its line; every other one is
// a count pointing at the full listing. Once per run, batch or not.
// Advisory — a listing, never a gate, and a failure never un-closes anything.
function reportSkills(projectRoot, closing) {
  let candidates;
  try {
    candidates = skillCandidates(projectRoot);
  } catch {
    return;
  }
  if (candidates.length === 0) return;
  const ids = new Set(closing);
  const fresh = candidates.filter((cand) => cand.source === "change" && ids.has(cand.id));
  const waiting = candidates.length - fresh.length;
  console.log("");
  console.log(c.gray("──── skills (advisory)"));
  for (const cand of fresh) {
    console.log(c.yellow("  ! ") + `${cand.id} is fix-shaped — capture the lesson while it is fresh: ` +
      c.cyan(`doctrina skill new ${cand.slug}`));
  }
  if (waiting > 0) {
    console.log(c.gray(`  ${waiting} ${fresh.length > 0 ? "older " : ""}candidate${waiting === 1 ? "" : "s"} waiting — \`doctrina skill suggest\``));
  }
}

// The other open changes, said at the one moment someone is looking (change
// 0201). A field review of 0.17: change 0078 shipped, stayed open, and no
// close after it said a word. A change that looks finished — applied, or
// every task ticked — and one open a week or more get a line each; the rest
// are a count. Advisory: it never moves the exit code.
function reportUnfinished(projectRoot, closing) {
  const others = unfinishedChanges(projectRoot, { exclude: closing });
  if (others.length === 0) return;
  const flagged = others.filter((ch) => ch.reason !== null);
  console.log("");
  console.log(c.gray(`──── other open changes (advisory) — ${others.length}`));
  for (const ch of flagged) {
    const age = ch.ageDays !== null ? `, opened ${ch.ageDays}d ago` : "";
    const how = ch.finished ? ` — ${c.cyan(`doctrina close ${ch.id}`)}` : "";
    console.log(c.yellow("  ! ") + `${ch.id}: ${ch.reason}${age}${how}`);
  }
  const quiet = others.length - flagged.length;
  if (quiet > 0) {
    console.log(c.gray(`  ${quiet} more open and recent — \`doctrina next\``));
  }
}

async function closeOne(projectRoot, id, flags) {
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  // A change id that does not resolve is the USAGE class, before any step
  // is sequenced (change 0114) — every sibling that takes a change id
  // answers 2; `close` answered 1 through the analyze step it ran first.
  if (!isDir(path.join(projectRoot, ".doctrina", "changes", id))) {
    console.error(c.red("error:") + ` change "${id}" not found at .doctrina/changes/${id}`);
    console.error(c.gray("hint: ") + "open changes: `doctrina next`");
    return EXIT.USAGE;
  }
  const force = flagBool(flags, "force", false);
  const archiveFlags = force ? new Map([["force", true]]) : new Map();

  // What the archive will refuse, asked BEFORE anything is applied (change
  // 0284). No step of the close ticks a box, so an unchecked task or
  // Verification item now is still unchecked at the archive — and the close
  // used to apply the delta to the spec first, leaving a change applied and
  // unarchivable. --force keeps its meaning: archive anyway, record the gap.
  // What is a person's to decide comes first, and --force does not waive it
  // (change 0394): an approval, a mandatory review, a task stopped after
  // repeated failures. Named before the boxes (change 0376): the tick
  // refuses without an approval, so a hint to tick sent the agent into a wall.
  const reason = (flagString(flags, "reason") ?? "").trim();
  /** @type {Array<{ gate: string, message: string }>} what this close went past, for the ledger and the dossier */
  const waived = [];
  const changeDirEarly = path.join(projectRoot, ".doctrina", "changes", id);
  const settles = (/** @type {import("../lib/person-decisions.js").PendingDecision[]} */ pending) => {
    if (pending.length === 0) return true;
    const given = exceptionGiven({ force, reason, interactive: isInteractive() });
    if (!given.ok) {
      console.error(c.red("error:") + ` close stopped before applying anything — ${pending[0].message}`);
      for (const d of pending.slice(1)) console.error(`  - ${d.message}`);
      console.error(c.gray("hint: ") + (given.why ? `${given.why} — ` : "") + "a person's step, not the agent's: stop here and tell the person — nothing was written");
      return false;
    }
    recordException(changeDirEarly, pending.map((d) => d.point), reason);
    for (const d of pending) {
      waived.push({ gate: d.point, message: `${d.short} — a person's exception: "${reason}"` });
      console.log(c.yellow("exception ") + `${d.short} — "${reason}" recorded in receipts.json`);
    }
    return true;
  };
  if (!settles(pendingDecisions(projectRoot, changeDirEarly, { closeAttests: true }))) return EXIT.GATE;
  if (!force) {
    const blockers = GATES.verification.blockers(projectRoot, path.join(projectRoot, ".doctrina", "changes", id), { closeAttests: true });
    if (blockers.length > 0) {
      console.error(c.red("error:") + ` close stopped before applying anything — the archive would refuse "${id}":`);
      for (const b of blockers) console.error(`  - ${b}`);
      // Every blocker `change check` names, not only the first gate's
      // (change 0402): two agents ticked the boxes the close named and met
      // the coverage refusal on the next close.
      const later = afterApplyRefusals(projectRoot, path.join(projectRoot, ".doctrina", "changes", id));
      if (later.length > 0) {
        console.error("  and once those are ticked, the close would also stop at:");
        for (const r of later) console.error(r.startsWith("  ") ? `    ${r.trim()}` : `  - ${r}`);
      }
      console.error(c.gray("hint: ") + `prove each box and tick it (\`doctrina change tick ${id}\` lists them; \`doctrina change check ${id}\` lists every blocker), then \`doctrina close ${id}\` again — nothing was written`);
      return EXIT.GATE;
    }
  }
  // The tasks' receipts (change 0355, ADR 0043), asked before anything is
  // applied: a ticked task whose Verify never ran here, failed, changed, ran
  // on other code or whose receipt was edited runs again; one failure stops
  // the close with nothing written. --force records the gap instead.
  const changeDirForReceipts = path.join(projectRoot, ".doctrina", "changes", id);
  // The adversarial review (change 0372): every recorded reproduction runs,
  // and one that fails is a confirmed defect.
  const findings = await runFindings(projectRoot, changeDirForReceipts, {
    sink: process.stdout,
    announce: (f) => console.log(c.cyan("run   ") + `finding ${f.category}: ${f.repro}`),
  });
  recordFindingsRun(changeDirForReceipts, findings.confirmed.length);
  const confirmedLeft = pendingDecisions(projectRoot, changeDirForReceipts).filter((d) => d.point === "findings");
  if (confirmedLeft.length > 0 && !exceptionGiven({ force, reason, interactive: isInteractive() }).ok) {
    console.error(c.red("error:") + ` close stopped before applying anything — the review's reproduction${findings.confirmed.length === 1 ? " fails" : "s fail"}:`);
    for (const f of findings.confirmed) console.error(`  - ${f.category}: ${f.claim} — \`${f.repro}\` ${f.timedOut ? "HANG" : `exit ${f.exit ?? "(did not start)"}`}`);
    console.error(c.gray("hint: ") + `fix the code until each Repro passes, then \`doctrina close ${id}\` again — nothing was written (\`doctrina review --change ${id} --findings\` runs them alone)`);
    if (force) console.error(c.gray("hint: ") + "--force does not waive a confirmed finding: a person goes past one with --force --reason \"<why>\" in a terminal");
    return EXIT.GATE;
  }
  if (!settles(confirmedLeft)) return EXIT.GATE;
  if (findings.ran.length > 0 && findings.confirmed.length === 0) console.log(c.green("ok") + ` the review's ${findings.ran.length} reproduction${findings.ran.length === 1 ? "" : "s"} no longer reproduce`);
  for (const f of findings.opinions) console.log(c.yellow("note: ") + `review finding without a usable Repro (an opinion, not a gate): ${f.claim || "(no claim)"}`);
  const receipts = await recheckReceipts(projectRoot, changeDirForReceipts, {
    sink: process.stdout,
    announce: (n, command, why) => console.log(c.cyan("run   ") + `task ${n}: ${command}` + c.gray(` — ${why}`)),
  });
  if (receipts.failed.length > 0 && !force) {
    console.error(c.red("error:") + ` close stopped before applying anything — ${receipts.failed.length === 1 ? "a ticked task's Verify fails" : `${receipts.failed.length} ticked tasks' Verify fail`}:`);
    for (const f of receipts.failed) {
      console.error(`  - task ${f.task}: ${f.command} — ` + (f.timedOut ? `HANG after ${f.timeout}s` : `exit ${f.exit ?? "(did not start)"}`));
    }
    console.error(c.gray("hint: ") + `fix what the output names, then \`doctrina close ${id}\` again — nothing was written (\`doctrina change tick ${id}\` runs one task's Verify alone)`);
    return EXIT.GATE;
  }
  // The failure just recorded may be the one that stops the task.
  if (!settles(pendingDecisions(projectRoot, changeDirForReceipts).filter((d) => d.point === "stopped"))) return EXIT.GATE;
  for (const f of receipts.failed) waived.push({ gate: "receipt", message: `task ${f.task}'s Verify fails (${f.command})` });
  if (receipts.rerun.length > 0 && receipts.failed.length === 0) {
    console.log(c.green("ok") + ` re-ran the Verify of ${receipts.rerun.length} task${receipts.rerun.length === 1 ? "" : "s"} — passed; receipts refreshed`);
  }
  // Writes outside the cards' Files: lines (change 0358): said, or — with
  // config "scope": "block" — refused before anything is applied.
  const scopeSaid = scopeFindings(projectRoot, id);
  if (scopeSaid.block && !force) {
    console.error(c.red("error:") + ` close stopped before applying anything — ${scopeSaid.lines[0]}`);
    return EXIT.GATE;
  }
  if (scopeSaid.block) waived.push({ gate: "scope", message: scopeSaid.lines[0] });
  for (const l of scopeSaid.lines) console.log(c.yellow("note: ") + l);
  if (receipts.unproven.length > 0) {
    console.log(c.yellow("note: ") + `task${receipts.unproven.length === 1 ? "" : "s"} ${receipts.unproven.join(", ")} ${receipts.unproven.length === 1 ? "has" : "have"} no Verify line — ticked on someone's word, not on a run (give a card \`Verify: <command>\`, or \`Verify: manual — <what was seen>\`)`);
  }

  // The gates that can stop the close AFTER the apply, asked before it
  // (change 0310, field report P1): the coverage of the specs as the delta
  // will leave them, computed in memory, and the docs and changelog gate,
  // which read only the change. A close that would stop there refuses now,
  // with nothing written — the apply-then-stop state needed hand repair.
  // An applied change resumes past this: its specs are already on disk.
  const changeDirFull = path.join(projectRoot, ".doctrina", "changes", id);
  const alreadyApplied = (listHeader(read(path.join(changeDirFull, "proposal.md")), "Status") ?? "").toLowerCase() === "applied";
  // Read before the archive moves the folder (change 0353): the questions
  // the sentence for the human repeats.
  const questions = openQuestions(changeDirFull);
  if (!force && !alreadyApplied) {
    const refusals = afterApplyRefusals(projectRoot, changeDirFull);
    if (refusals.length > 0) {
      console.error(c.red("error:") + ` close stopped before applying anything — it would stop after the apply:`);
      for (const r of refusals) console.error(r.startsWith("  ") ? `  ${r}` : `  - ${r}`);
      console.error(c.gray("hint: ") + `fix them, then \`doctrina close ${id}\` again — nothing was written (\`--force\` closes anyway and records the gap)`);
      return EXIT.GATE;
    }
  }
  // Set by the docs gate when it fails, so a --force close can record the
  // gap in the ledger after the archive lands.
  /** @type {{ signals: string[] } | null} */
  let docsGap = null;

  // Scope the coverage gate to the capabilities THIS change touches (its
  // deltas), so one deliberately deferred spec elsewhere in the tree cannot
  // block closing a change that never went near it (0.11.0 field review
  // item 4). A change with no deltas (chore / metadata-only) falls back to
  // the whole-tree gate — there is no narrower honest scope for it.
  const touched = touchedCapabilities(projectRoot, id);
  // The capabilities whose verify checks this close runs (change 0324).
  const scope = verifyScope(projectRoot, touched);
  /** @type {FlagMap} */
  const coverageFlags = new Map([["strict", true]]);
  let coverageRerun = "doctrina coverage --strict";
  /** @type {Map<string, { texts: Set<string>, numbers: Set<number> }> | null} */
  let coverageCarry = null;
  /** @type {{ written: number, proven: number, deferred: number } | null} */
  let tally = null;
  if (touched.length > 0) {
    coverageFlags.set("only", touched.join(","));
    coverageRerun = `doctrina coverage --strict --only ${touched.join(",")}`;
    // And to the criteria it writes (change 0299, ADR 0034): an unproven
    // criterion this change never touched is carried debt, said, not gated.
    const carry = criteriaWritten(changeDeltaOps(path.join(projectRoot, ".doctrina", "changes", id)));
    if (carry.size > 0) {
      coverageCarry = carry;
      coverageRerun = `doctrina close ${id}`;
    }
  }

  // How each declared step actually runs, keyed by the step id in
  // SEQUENCES.close. The DECLARATION owns which steps exist, in what order,
  // and how hard each bites (lib/gates.js, audit finding F1); this table owns
  // only how to execute one in-process. A step declared with no runner here
  // falls back to spawning its declared `argv`, so a gate added to the
  // sequence appears in `close` — and in `doctor` and the CI action —
  // without a second edit; a drift test pins the two together.
  //
  // Each runner returns an exit code and may replace the step's label or
  // rerun line with a context-aware one (the coverage scope, the --force
  // archive), which is rendering, not sequencing.
  const verifyConfigured = isFile(path.join(projectRoot, ".doctrina", "verify.json"));
  // The boxes this close proves, ticked by it when their gate passes
  // (change 0307, ADR 0035) — never by `change tick --all` before the proof.
  const attest = (/** @type {"verify" | "coverage"} */ gate, /** @type {number} */ code) => {
    if (code !== 0) return code;
    for (const text of tickAttested(projectRoot, path.join(projectRoot, ".doctrina", "changes", id), gate)) {
      // A coverage that passed with nothing proven says so (change 0375).
      const what = gate === "coverage" && tally && tally.written > 0 && tally.proven < tally.written
        ? `coverage passed with ${tally.proven} of ${tally.written} criteria proven${tally.deferred ? `, ${tally.deferred} deferred` : ""}`
        : `${gate} passed`;
      console.log(c.green("ticked ") + `"${text.length > 60 ? text.slice(0, 57) + "…" : text}" — ${what}`);
    }
    return code;
  };
  const runners = {
    // An applied change resumes here: analyze asks it only the integrity
    // checks (change 0221).
    analyze: { run: () => analyze.run([id], new Map()) },

    // ADR checkpoint (operator review §4.6): the playbook's "record an ADR"
    // step was skippable in silence. Advisory — it names the accepted ADRs
    // whose text cites the touched capabilities and the amend commands, but
    // an ADR merely mentioning a capability is normal, so it never blocks.
    "adr-checkpoint": {
      run: async () => {
        if (printAdrCheckpoint(projectRoot, touched, { c }) === 0) {
          // "No ADR cites these capabilities" is conformance only when there
          // ARE accepted ADRs to cite them. With none on disk the sentence is
          // vacuously true, and printing it as `ok` reads as a decision
          // checked rather than a checkbox with nothing behind it (0089).
          const accepted = acceptedDecisionCount(projectRoot);
          if (accepted === 0) {
            console.log(c.gray("·      no accepted ADR in the tree — nothing to check the change against"));
          } else {
            console.log(c.green("ok") + ` no accepted ADR cites the touched capabilities (${accepted} checked)`);
          }
        }
        return 0;
      },
    },

    // The review runs against the working tree, which for a close IS the
    // change's diff: the work is done and not yet archived. It is told which
    // change it is reviewing (change 0200): the deltas it carries are the
    // spec updates, merged one step later by `apply`, and code under a
    // capability the change carries no delta for is one line, not one
    // break per capability. Its exit code is
    // discarded on purpose — the step is declared advisory, and an advisory
    // step that could still move the close's result would be advisory in name
    // only. A crash is caught by the loop and reported the same way.
    review: {
      run: async () => {
        await review.run([], new Map([["change", id]]));
        return 0;
      },
    },

    apply: {
      run: async () => {
        change.applyContext.fromClose = true;
        try { return await change.run(["apply", id], new Map()); } finally { change.applyContext.fromClose = false; }
      },
    },

    // The RUNTIME gate (audit finding F2). RT01–RT05 live in lib/runtime.js
    // and no default driver ran them: `close` did not, `validate` only under
    // --runtime, and the published action not at all — so the one class of
    // break every structural gate is blind to (the declaration that no
    // longer matches the running system) reached production green. It sits
    // after `apply`, because the deltas the apply just merged are what may
    // have moved the surface the contract describes. A driver over
    // lib/runtime.js: the same findings `contract check`, `triage` and
    // `doctor` render, so the five can never disagree.
    //
    // Severity decides the level: an `error` blocks the close, a `warn` is
    // reported and the close continues. A project with no contracts — or
    // with contracts that declare no Wiring/Selectors rows — is not passing,
    // it is UNCHECKED, and saying so is what stops silence from reading as
    // proof.
    runtime: {
      run: async () => {
        const { findings, contracts, declared } = collectRuntimeFindings(projectRoot);
        if (contracts === 0) {
          console.log(c.gray("·      no contracts — nothing declares a runtime surface"));
          return 0;
        }
        for (const f of findings) {
          const mark = f.level === "error" ? c.red("  ✗ ") : c.yellow("  ! ");
          console.log(mark + `${f.contract}: ${f.message}` + c.gray(` [${f.code}]`));
          console.log(`      ${c.gray(`fix: ${f.remedy}`)}`);
        }
        const errs = findings.filter((f) => f.level === "error").length;
        if (errs > 0) {
          console.error(c.red("error:") + ` ${errs} contract finding${errs === 1 ? "" : "s"} block${errs === 1 ? "s" : ""} the close — the same ${errs === 1 ? "one" : "ones"} \`doctrina contract check\` reports`);
          return 1;
        }
        if (declared === 0) {
          console.log(c.yellow("warn:  ") +
            `${contracts} contract${contracts === 1 ? "" : "s"}, 0 Wiring/Selectors rows — the runtime surface is unchecked`);
          return 0;
        }
        const warns = findings.length;
        console.log(c.green("ok") + ` ${declared} declared row${declared === 1 ? " holds" : "s hold"}` +
          (warns > 0 ? c.gray(`; ${warns} advisory finding${warns === 1 ? "" : "s"} above`) : ""));
        return 0;
      },
    },

    // The Implementation header, PROPOSED rather than remembered (audit
    // finding F10). The `work` playbook asked the agent twice to advance a
    // field whose correct value coverage had already computed one file over.
    // Advisory and non-mutating by design: the close prints the `set-header`
    // op for the capabilities this change touched, and a human — or
    // `spec set --implementation auto` — applies it. A gate that rewrote the
    // claim it checks would be marking its own homework.
    implementation: {
      run: async () => {
        const scope = touched.length > 0 ? new Set(touched) : null;
        const derived = derivedImplementations(projectRoot, { only: scope });
        const proposals = [];
        for (const [cap, row] of derived) {
          const specPath = path.join(projectRoot, ".doctrina", "specs", cap, "spec.md");
          if (!isFile(specPath)) continue;
          const mismatch = implementationMismatch(specHeader(read(specPath), "Implementation"), row.derived);
          if (mismatch) proposals.push({ cap, row, mismatch });
        }
        if (derived.size === 0) {
          // "Every touched spec matches" over ZERO specs is vacuously true.
          // A chore in a project with no capability spec reached this and was
          // told its implementation headers were in order (change 0089).
          console.log(c.gray("·      no spec to check — the change touches no capability"));
          return 0;
        }
        if (proposals.length === 0) {
          console.log(c.green("ok") + ` every touched spec's Implementation header matches its coverage (${derived.size} checked)`);
          return 0;
        }
        for (const { cap, row, mismatch } of proposals) {
          console.log(c.yellow("  ! ") + `${cap}: Implementation is "${mismatch.written}" but ` +
            `${row.covered}/${row.total} criteria have resolving proof`);
          console.log(`      ${c.gray("delta op: ")}${c.cyan(mismatch.op)}`);
          console.log(`      ${c.gray("or:       ")}${c.cyan(`doctrina spec set ${cap} --implementation auto`)}`);
        }
        return 0;
      },
    },

    // verify is conditional: skipped with a loud note when no verify.json is
    // declared, because a project may not have wired the real gate yet.
    verify: verifyConfigured
      // --reuse (change 0203): the suite the agent just ran by hand, or the
      // one the previous id of this batch ran, on byte-identical code, is
      // not run a second time. Anything that differs runs everything.
      // --only (change 0324, ADR 0040): the checks that prove the touched
      // capabilities and what depends on them; a check with no declared
      // capabilities still runs.
      ? {
        // The step keeps its label: agents and tests read `close stopped
        // at "verify"`. The cut is said inside it.
        rerun: scope.length > 0 ? `doctrina verify --only ${scope.join(",")}` : undefined,
        run: async () => {
          if (scope.length > 0) console.log(c.gray(`scope: ${scope.join(", ")} — a check that declares only other capabilities is not this change's`));
          return attest("verify", await verify.run([], new Map(/** @type {[string, string|boolean][]} */ ([["reuse", true], ...(scope.length > 0 ? [["only", scope.join(",")]] : [])]))));
        },
      }
      : { skip: "no .doctrina/verify.json — declare the real gate with `doctrina verify --init`" },

    coverage: {
      label: touched.length > 0 ? `coverage (scoped: ${touched.join(", ")})` : "coverage",
      rerun: coverageRerun,
      run: async () => {
        const code = await coverage.run([], coverageFlags, { carry: coverageCarry, carryAll: touched.length === 0 });
        reportDependentCoverage(projectRoot, touched);
        // What the closing line may say about proof (change 0375).
        if (coverageCarry) tally = proofTally(projectRoot, coverageCarry);
        return attest("coverage", code);
      },
    },

    // trace is advisory (provenance is a warning, not a hard gate): report it,
    // never let it block the close.
    trace: { run: async () => { await trace.run([], new Map()); return 0; } },

    // Docs ship inside the change (D2): a change that alters a documented
    // surface — a command, a flag, an exit code — closes only with the
    // documentation that describes it. A blocking gate, because a docs
    // phase scheduled after the work never happens; --force is the same
    // escape hatch archive offers, and records the gap in the ledger.
    docs: {
      run: async () => {
        const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
        const r = checkDocsImpact(projectRoot, changeDir);
        if (r.ok) {
          console.log(c.green("ok") + ` ${r.reason}`);
          // Documentation says how it works; the changelog says that it
          // changed. Asking only the first is how thirteen changes closed in
          // one session with an empty `## [Unreleased]` behind them.
          const log = checkChangelogImpact(projectRoot, changeDir);
          if (log.ok) {
            // One line when both answers are the same sentence (change 0202):
            // "touches no documented surface" twice read as two checks.
            if (log.reason !== r.reason) console.log(c.green("ok") + ` ${log.reason}`);
            return 0;
          }
          console.error(c.red("error:") + ` this change ${log.reason}:`);
          for (const s of log.signals) console.error(`  - ${s}`);
          console.error(c.gray("hint: ") + "add an entry under the changelog's unreleased heading" +
            ", or pass --force to close anyway (records the gap)");
          docsGap = log;
          return 1;
        }
        console.error(c.red("error:") + ` this change ${r.reason}:`);
        for (const s of r.signals) console.error(`  - ${s}`);
        for (const site of signalSites(projectRoot, changeDir, r.signals)) console.error(c.gray("    named at ") + site);
        // The remedy comes out of the project being checked, never out of
        // Doctrina's own repository (change 0058): an adopting project with
        // no `docs/` was being told to write English AND Portuguese and to
        // read a skill it does not have.
        console.error(c.gray("hint: ") + docsRemedy(projectRoot) + ".");
        // THE SECOND ANSWER, NAMED WHERE IT IS NEEDED.
        //
        // The gate reads names, and a name is all it can see: a change that
        // explains an effect, or a Scope boundaries line saying what it does
        // NOT touch, reads exactly like one that alters the command. When the
        // only remedy on offer was `--force`, an author looking at a false
        // positive took the worst of the two exits — the ledger fills with
        // gaps that were never gaps, and a real one stops standing out.
        //
        // The declaration exists for precisely this (change 0139) and was
        // named nowhere the author would be looking.
        console.error(c.gray("      ") + "if the names above are only MENTIONED, say so on the record: " +
          "add `- **Documented surface:** n/a — <why>` to the proposal.");
        console.error(c.gray("      ") + "or pass --force to close anyway (records the gap).");
        docsGap = r;
        return 1;
      },
    },

    archive: {
      rerun: `doctrina change archive ${id}${force ? " --force" : ""}`,
      run: () => change.run(["archive", id], archiveFlags),
    },

    // In-process, like every other runner here: the close starts no subprocess
    // of its own binary, and a criterion holds it to that.
    "index-drift": { run: () => indexRebuild.run(["rebuild"], new Map([["check", true]])) },

    validate: { run: () => validate.run([], new Map(), { focus: touched }) },
  };

  const steps = sequence("close").map((step) => {
    const runner = runners[step.id] ?? {};
    return {
      id: step.id,
      label: runner.label ?? step.label,
      rerun: runner.rerun ?? stepRerun(step, id),
      forceable: step.level === "forceable",
      advisory: step.level === "advisory",
      skip: runner.skip,
      // A step declared with no in-process runner is a gap in THIS file, and
      // it is reported as one — the same answer `doctor` gives (change 0060).
      // The close used to shell out to its own binary here instead, which was
      // the second integration style change 0045 removed from `doctor`; every
      // declared step has a runner and a test holds it that way, so the
      // fallback was a second answer to a question nobody could reach.
      run: runner.run ?? (() => missingRunner(step)),
    };
  });

  // The banner is the declaration read aloud, so it cannot fall behind the
  // sequence it announces the way a hand-maintained string did.
  console.log(c.bold(`Closing change ${id}`) +
    c.gray(` — ${sequence("close").map((s) => s.label.replace(" (advisory)", "")).join(" → ")}`));

  // What the closing line is allowed to claim. A step that was SKIPPED was
  // not performed, and the conclusion used to say "verified, archived, and
  // validated" as a fixed string — including on a close whose own step 7 had
  // just printed `skip   no .doctrina/verify.json`. The final line is the one
  // sentence a human reads before approving; a word it did not earn is the
  // most expensive claim in the tree (change 0089).
  const ran = new Set();
  const skippedSteps = [];
  // What the apply is about to write, as it is now (change 0317, ADR 0039):
  // a step that stops the close after the apply and before the archive puts
  // it back, so a stopped close leaves the project as it found it. A resumed
  // close (the change already applied) has nothing of its own to undo.
  const undo = alreadyApplied ? null : snapshotApply(projectRoot, changeDirFull);
  let applyStarted = false;

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    console.log("");
    console.log(c.gray(`──── ${i + 1}/${steps.length} ${step.label}`));
    if (step.skip) {
      console.log(c.yellow("skip   ") + step.skip);
      skippedSteps.push(step);
      continue;
    }
    if (step.id === "apply") applyStarted = true;
    let code;
    try {
      code = await step.run();
    } catch (err) {
      code = 1;
      console.error(c.red("error:") + ` ${err.message}`);
    }
    if (code !== 0) {
      // The declared level decides, not the runner: an advisory step reports
      // and the close carries on, which is what "advisory" means in
      // lib/gates.js and what the surfaces must agree on.
      if (step.advisory) {
        console.log(c.yellow("warn:") + ` "${step.label}" reported findings (advisory — the close continues)`);
        continue;
      }
      // A forceable gate under --force warns and continues, matching how
      // `change archive --force` handles incomplete verification: the gap
      // is recorded, not hidden.
      if (code !== 0 && step.forceable && force) {
        console.log(c.yellow("warn:") + ` proceeding past "${step.label}" (--force) — the gap is recorded in the ledger`);
        continue;
      }
      console.log("");
      console.log(c.red(`✗ close stopped at "${step.label}"`) + c.gray(` (step ${i + 1}/${steps.length})`));
      // Stopped after the apply began and before the archive: the apply is
      // undone (change 0317), so the next close starts from the same tree.
      if (undo && applyStarted && !ran.has("archive")) {
        const restored = restoreApply(projectRoot, undo);
        console.log(c.yellow("undone ") + (restored.length > 0
          ? `the apply — ${restored.join(", ")} ${restored.length === 1 ? "is" : "are"} back as before this close; nothing this close wrote is left`
          : "nothing to undo — this close wrote no file before it stopped"));
        console.log(c.gray("Fix it, then run the whole close again (the step alone checks the fix, on the tree before the apply):"));
        console.log(`    ${c.cyan(`doctrina close ${id}`)}`);
        console.log(`    ${c.cyan(step.rerun)}`);
        return 1;
      }
      // Past the archive (change 0341): the change is no longer open, so a
      // second close answers "not found" — the step alone is the rerun.
      if (ran.has("archive")) {
        const archivedAt = archivedPathOf(projectRoot, id);
        console.log(c.gray(`The change is already archived${archivedAt ? ` at ${archivedAt}` : ""} — the specs hold the delta and \`doctrina close ${id}\` has nothing left to run. Fix what the step names, then rerun it:`));
        console.log(`    ${c.cyan(step.rerun)}`);
        return 1;
      }
      // A close that resumed an applied change: the spec holds the delta
      // (change 0295); the close resumes from here.
      if (ran.has("apply") || alreadyApplied) console.log(c.gray(`The delta is already applied to the spec; \`doctrina close ${id}\` resumes from here and does not apply it again.`));
      console.log(c.gray("Fix it, then rerun the step or the whole close:"));
      console.log(`    ${c.cyan(step.rerun)}`);
      console.log(`    ${c.cyan(`doctrina close ${id}`)}`);
      return 1;
    }
    ran.add(step.id);
    // What the close went past before the apply — a receipt that fails, a
    // write outside the scope, a person's exception — is history once the
    // change archived (change 0394), whatever the steps after it say: the gap
    // used to be named on the screen and nowhere else.
    if (step.id === "archive" && waived.length > 0) {
      recordForcedGap(projectRoot, id, "close", waived);
      console.log(c.yellow("ledger") + ` recorded ${waived.length} gap${waived.length === 1 ? "" : "s"} this close went past`);
    }
  }

  // Record a forced docs gap in the ledger, so history shows the change
  // shipped without its documentation rather than showing nothing.
  if (docsGap) {
    const ledgerPath = ledgerFile(projectRoot);
    if (isFile(ledgerPath)) {
      // Written in the ledger's own entry grammar (change 0046): a waived
      // gate no reader can find is the same as an unrecorded one.
      appendLedgerLine(projectRoot, docsGapLine(id, /** @type {{ signals: string[] }} */ (/** @type {unknown} */ (docsGap)).signals));
      console.log(c.yellow("ledger") + " recorded the docs gap");
    }
  }

  console.log("");
  console.log(c.green(`✓ change ${id} closed`) + c.gray(closingClaim(ran, skippedSteps, tally)));
  // Where it went, and the sentence for the human (change 0214): the close
  // moves the change out of every default read, and a field review found
  // the person asking for "the doctrina work" of work already archived.
  const archived = archivedPathOf(projectRoot, id);
  // The dossier (change 0369): what changed, who authorised it, how it is
  // known to work — gathered from what the change already recorded.
  if (archived) {
    try {
      writeDossier(projectRoot, path.join(projectRoot, archived), id, waived);
      console.log(c.green("dossier ") + `${archived}dossier.md` + c.gray(" — for the pull request (dossier.json beside it)"));
    } catch { /* a dossier that cannot be written never undoes a close */ }
  }
  if (archived) {
    console.log(c.bold("Tell the human: ") + `change ${id} is closed — archived at ${archived}` +
      (receipts.manual.length > 0 ? `; task${receipts.manual.length === 1 ? "" : "s"} ${receipts.manual.join(", ")} ${receipts.manual.length === 1 ? "was" : "were"} declared by hand (Verify: manual), not run` : "") +
      (questions.length > 0 ? `; it leaves ${questions.length === 1 ? "an open question" : `${questions.length} open questions`} for you: ${questions.map((q) => `"${q}"`).join("; ")}` : ""));
  }
  console.log(c.gray("Next: ") + c.cyan("doctrina next"));
  return 0;
}

// A step the sequence declares and this file does not implement. The gate map
// is the single source of truth for what a close runs (ADR 0017), so a step
// with no runner here is a defect in this file — not a reason to start a
// second process and not a reason to pass silently. `doctor` reaches the same
// conclusion for its own reporters; the two drivers now give one answer.
// The closing sentence, built from the steps that actually ran.
//
// Each word names one step: `verify` -> verified, `archive` -> archived,
// `validate` -> validated. A step that was skipped loses its word and is
// named instead, so the line can never claim more than the run performed.
function closingClaim(ran, skippedSteps, tally = /** @type {{ written: number, proven: number, deferred: number } | null} */ (null)) {
  // "verified" names the verify step, never a proof (change 0375): the line
  // also says how many criteria this change writes are proven.
  const proof = tally && tally.written > 0
    ? ` ${tally.proven} of ${tally.written} criteria this change writes ${tally.written === 1 ? "is" : "are"} proven` +
      (tally.deferred > 0 ? `; ${tally.deferred} deferred (the spec declares the gap)` : "") + "."
    : "";
  return closingWords(ran, skippedSteps) + proof;
}

function closingWords(ran, skippedSteps) {
  const words = [
    ["verify", "verified"],
    ["archive", "archived"],
    ["validate", "validated"],
  ].filter(([stepId]) => ran.has(stepId)).map(([, word]) => word);

  const claimed = words.length === 0
    ? ""
    : words.length === 1
      ? ` — ${words[0]}.`
      : ` — ${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}.`;

  const skipped = skippedSteps.map((s) => s.label.replace(" (advisory)", ""));
  if (skipped.length === 0) return claimed || " — no gate ran.";
  return `${claimed || " —"} ${skipped.length === 1 ? "Skipped" : "Skipped"}: ${skipped.join(", ")}.`;
}

// The archive folder a just-closed change landed in, newest first.
function archivedPathOf(projectRoot, id) {
  const dir = path.join(projectRoot, ".doctrina", "changes", "archive");
  if (!isDir(dir)) return null;
  const name = readdirSync(dir).sort().reverse().find((n) => n.endsWith(`-${id}`) && /^\d{4}-\d{2}-\d{2}-/.test(n));
  return name ? `.doctrina/changes/archive/${name}/` : null;
}

function missingRunner(step) {
  console.error(c.red("error:") +
    ` "${step.label}" is declared in the close sequence but has no runner here`);
  if (step.argv) {
    console.error(c.gray("hint: ") + `run it directly: doctrina ${step.argv.join(" ")}`);
  }
  return 1;
}

// The capabilities this change's deltas target — the honest scope for its
// coverage gate. Read from the change folder's specs/**/delta.md files.
// The capabilities that DECLARE a dependency on what this change touched,
// with their coverage — advisory, never part of the verdict (change 0046).
//
// The scope exists because one deliberately deferred spec elsewhere in the
// tree must not block a change that never went near it, and widening the gate
// to dependents would give that problem straight back. What a closing agent
// actually needs is the pointer: this change moved ground something else
// stands on, and here is how well that something is proven today.
function reportDependentCoverage(projectRoot, touched) {
  if (touched.length === 0) return;
  const dependents = dependentsOf(projectRoot, touched);
  if (dependents.length === 0) return;
  const byCap = new Map(summarize(projectRoot).perCap.map((r) => [r.cap, r]));
  console.log(c.gray("  dependents of the touched capabilities (advisory — not part of this gate):"));
  for (const dep of dependents) {
    const row = byCap.get(dep.capability);
    const proof = row && row.total > 0
      ? `${row.covered}/${row.total} criteria proven` + (row.dangling ? `, ${row.dangling} dangling` : "")
      : "no acceptance criteria";
    console.log(`    ${c.cyan(dep.capability)} depends on ${dep.dependsOn.join(", ")} — ${proof}` +
      c.gray(`  (doctrina why ${dep.capability})`));
  }
}

function touchedCapabilities(projectRoot, id) {
  return deltaCapabilities(path.join(projectRoot, ".doctrina", "changes", id));
}

// The sequence is DECLARED once, in lib/gates.js, and rendered here. It used
// to be typed out in this string, which is how the help came to name ten
// steps of thirteen — review, implementation, docs and the index-drift check
// were added over time and the paragraph was not.
const SEQUENCE = wrapArrows(sequenceLabels("close"), 70, "  ");

function wrapArrows(labels, width, indent) {
  const lines = [];
  let line = "";
  for (const label of labels) {
    const piece = line === "" ? label : `${line} → ${label}`;
    if (piece.length + indent.length > width && line !== "") {
      lines.push(indent + line + " →");
      line = label;
    } else line = piece;
  }
  if (line !== "") lines.push(indent + line);
  return lines.join("\n");
}

export const help = `
Usage: doctrina close <id...> [--force [--reason "<why>"]]

Run the whole closing sequence for a change in one pass, stopping at the
first failure with the exact command to rerun:

${SEQUENCE}

then two advisory notes, once per run: the skill candidate a just-closed
fix-shaped change produced (the others are a count), and the other open
changes that look finished or are a week old.

The coverage gate is scoped to the capabilities the change's deltas touch,
so a deliberately deferred spec elsewhere cannot block an unrelated close;
a change with no deltas gates on the whole tree. The runtime gate holds the
contracts' declared wiring, enums and selectors to the implementation (the
RT01-RT05 checks \`contract check\` renders): an error blocks, a warning is
reported and the close continues, and a project with no contracts — or with
contracts declaring no rows — is reported UNCHECKED rather than passing.
verify is skipped (with a note) when no .doctrina/verify.json is declared;
trace, the ADR checkpoint
(accepted ADRs citing the touched capabilities — amend via \`decision
supersede\`, not silence), and the closing skill-suggest listing are
advisory (reports, never blockers). This is a driver over the existing
commands so the agent makes one call instead of thirteen and the human
approves once.

Multiple ids close in sequence, each independently; the exit code is the
worst per-id result. Preview what close would refuse: \`doctrina change
check <id>\`.

Options:
  --force    Pass through to \`change archive\` (archive even if verification
             is incomplete) and past a failing task, the scope and the docs
             gate; each gap is recorded in the ledger and the dossier. It
             never stands in for a person: an unapproved high-risk plan, a
             missing review, a confirmed finding or a stopped task still
             refuses.
  --reason <why>
             With --force, in an interactive terminal: a person goes past
             one of those, and the exception is recorded with the reason.
`;
