// @ts-check
import path from "node:path";
import { conflictedArtifacts } from "./conflict-markers.js";
import { readdirSync } from "node:fs";
import { isDir, isFile, read, relPath, walk } from "./fs-ops.js";
import * as idx from "./index-json.js";
import { deriveIndex, indexesMatch, listHeader, specHeader } from "./scan.js";
import { checklistProgress } from "./doc-model.js";
import { taskBoxes, waitingOn } from "./task-card.js";
import { openRecurring } from "./failure-log.js";
import { approvalState } from "./risk-approval.js";
import { checkTransition } from "./gates.js";
import { collectRuntimeFindings } from "./runtime.js";
import { FIX_SHAPED } from "./lexicon.js";
import { closeCoverageGaps, summarize as coverageSummary } from "./coverage-model.js";
import { summarize as traceSummary } from "./trace-model.js";
import { projectWorkspaceLine } from "./workspace-view.js";
import { cdThen, qarg } from "./shell.js";

// What comes next, as DATA (change 0032).
//
// This used to live in `commands/next.js` and return strings: the CLI
// assembled `"doctrina change archive 0031 — applied but not archived"`
// character by character, and then handed the agent a sentence to
// re-interpret in order to re-issue the command it had just built. Even
// `--json` returned that same prose inside quotes. Every other part of the
// framework exists to keep a machine from having to read English; this was
// the one place the deterministic chain leaked back into it.
//
// So an action is a record. `text` is the human rendering, built HERE from
// the same fields, so the sentence and the structure can never disagree —
// one builder owns both. A machine branches on `command`/`args`; a person
// reads `text`; `next --run` executes the first `runnable` one.

/**
 * @typedef {object} Action
 * @property {string} id        Stable slug for the KIND of action, not the instance.
 * @property {string|null} command  The doctrina operation ("change archive"), or null
 *                                  when the next step is authorship, not a command.
 * @property {string[]} args
 * @property {string} why       One line: why this is next.
 * @property {string|null} gate The gate this action clears, when it clears one.
 * @property {"blocking"|"advisory"} severity
 * @property {boolean} runnable Whether `next --run` may execute it unattended.
 * @property {string} text      The rendered line. Derived from the fields above.
 */

/**
 * Build one action. `text` is derived unless the line needs a shape the
 * default does not cover (a command embedded mid-sentence, a placeholder
 * argument the caller must fill in).
 *
 * `runnable` defaults to FALSE and is opted into deliberately. An action is
 * runnable only when running it unattended is both safe and the whole of
 * what the action asks for. Anything that needs a human to DECIDE —
 * accepting an ADR, writing a proposal, capturing a skill, ticking a box —
 * is not runnable however mechanical the edit would be, because the edit is
 * not the work.
 *
 * @param {Partial<Action> & { id: string, why: string }} spec
 * @returns {Action}
 */
export function action(spec) {
  const command = spec.command ?? null;
  const args = spec.args ?? [];
  return {
    id: spec.id,
    command,
    args,
    why: spec.why,
    gate: spec.gate ?? null,
    severity: spec.severity ?? "blocking",
    runnable: spec.runnable ?? false,
    text: spec.text ?? defaultText(command, args, spec.why),
  };
}

/** The invocation a person would type, or null when there is no command. */
export function invocation(a) {
  if (!a.command) return null;
  return `doctrina ${[a.command, ...a.args].join(" ")}`;
}

function defaultText(command, args, why) {
  const cmd = command ? `doctrina ${[command, ...args].join(" ")}` : null;
  return cmd ? `${cmd} — ${why}` : why;
}

/**
 * The priority-ordered action list. Shared by `next`, `prime`, `handoff`
 * and `watch`.
 *
 * `gates` is the already-collected gate state, passed in by `snapshot.js`
 * so the whole read costs one collection (change 0037). Omitted — as `next`
 * omits it — the collectors run here instead; the answer is the same either
 * way, which is the point.
 *
 * @param {string} projectRoot
 * @param {{ coverage?: any, trace?: any, verify?: any }} [gates]
 * @returns {Action[]}
 */
export function computeActions(projectRoot, gates = {}) {
  /** @type {Action[]} */
  const actions = [];

  // A MERGE THAT STOPPED INSIDE AN ARTIFACT comes before everything (change
  // 0250): every action below is computed from files that hold both halves
  // of a conflict, and the next thing an agent does with a spec is read it.
  try {
    const conflicted = conflictedArtifacts(projectRoot);
    if (conflicted.length > 0) {
      const first = path.relative(projectRoot, conflicted[0].file).split(path.sep).join("/");
      actions.push(action({
        id: "merge-conflict",
        command: "validate",
        gate: "structure",
        runnable: false,
        why: `${conflicted.length} artifact${conflicted.length === 1 ? " carries" : "s carry"} git's merge conflict markers (first: ${first}:${conflicted[0].line})`,
        text: `resolve the merge conflict in ${first} (line ${conflicted[0].line})${conflicted.length > 1 ? ` and ${conflicted.length - 1} more` : ""} — keep what both branches meant and delete the marker lines; \`doctrina validate\` names each file`,
      }));
    }
  } catch { /* an unreadable tree is reported by the checks below */ }

  // RUNTIME FIRST (change 0029). A declared wiring that does not hold is
  // not a queue item — it is the reason the last run lied. After a job goes
  // green having executed nothing, "open a change on the observability
  // capability" sends the agent to polish the Markdown of an empty-state
  // message while the cause sits in a file no other action names. A broken
  // declaration outranks every artifact chore below it.
  try {
    const runtime = collectRuntimeFindings(projectRoot);
    const errs = runtime.findings.filter((f) => f.level === "error");
    if (errs.length > 0) {
      actions.push(action({
        id: "runtime-declarations",
        command: "triage",
        gate: "runtime",
        runnable: true,
        why:
          `${errs.length} runtime declaration${errs.length === 1 ? " does" : "s do"} not hold ` +
          `(first: ${errs[0].code} ${errs[0].message.slice(0, 80)}${errs[0].message.length > 80 ? "…" : ""})`,
      }));
    }
  } catch {
    // A malformed contract is `validate`'s finding to make, not a reason
    // for `next` to fall over.
  }

  // A pending intake is the very first thing to resolve: until it is
  // converted, product.md and the specs are still empty scaffolding.
  const intakePath = path.join(projectRoot, ".doctrina", "intake.md");
  const intakeExists = isFile(intakePath);
  if (intakeExists) {
    const status = (listHeader(read(intakePath), "Status") ?? "pending").toLowerCase();
    if (status !== "converted") {
      actions.push(action({
        id: "intake-pending",
        command: "intake",
        runnable: true,
        why: "a pending intake awaits conversion into product.md and specs",
      }));
    }
  } else if (specCapabilities(projectRoot).length === 0) {
    // And the state BEFORE that one, which had no action at all (second
    // audit). `init` does not write an intake.md — deliberately: an empty
    // pending intake would be a mould passing for content, which change 0065
    // just made a refusable thing. So the condition that means "the specs are
    // not written yet" is read from what IS on disk: no capability spec.
    //
    // Without this the bootstrap door was invisible at exactly the moment it
    // was needed. The hub tells the agent to check a file `init` never
    // creates, and `prime`, `next` and `doctor` named `intake` nowhere.
    actions.push(action({
      id: "bootstrap-unspecced",
      command: "intake",
      args: ["--text", '"<what this project is>"'],
      severity: "blocking",
      why: "no capability is specced yet, so nothing states what this project must do",
      text: 'doctrina intake --text "<what this project is>" — no capability is specced yet; ' +
        "for an existing codebase, `doctrina intake --from-code` takes its inventory as the intake (`doctrina work --from-diff` backfills one change from code already written)",
    }));
  }

  // Index drift comes right after the intake (change 0193). It used to be
  // surfaced LAST as "silent rot" — but `validate` reports it as an error,
  // the close's index-drift step blocks on it, the fix is one runnable
  // command, and the actions below read the very index that drifted. Ranked
  // fifth, under advisory nudges, it told the agent to polish product.md
  // before running the one command that unblocked everything.
  try {
    const current = idx.load(projectRoot);
    if (!indexesMatch(deriveIndex(projectRoot, current), current)) {
      actions.push(action({
        id: "index-drift",
        command: "index rebuild",
        gate: "index",
        runnable: true,
        why: "index.json has drifted from the tree",
      }));
    }
  } catch {
    actions.push(action({
      id: "index-unreadable",
      command: "index rebuild",
      gate: "index",
      runnable: true,
      why: "index.json is missing or unreadable",
    }));
  }


  // Open changes drive the loop: finish what is started before opening more.
  const changesDir = path.join(projectRoot, ".doctrina", "changes");
  if (isDir(changesDir)) {
    for (const id of readdirSync(changesDir).sort()) {
      if (id === "archive" || id.startsWith(".")) continue;
      if (!isDir(path.join(changesDir, id))) continue;
      const proposalPath = path.join(changesDir, id, "proposal.md");
      if (!isFile(proposalPath)) {
        actions.push(action({
          id: "change-missing-proposal",
          why: `add a proposal.md to .doctrina/changes/${id}/ (open changes need one)`,
        }));
        continue;
      }
      const status = listHeader(read(proposalPath), "Status") ?? "proposed";
      if (status === "applied") {
        // The close, not the archive (change 0201). 0.17 retired the
        // hand-driven tail — `close` skips the apply it already did and
        // still runs verify, coverage and the docs gate — but this line kept
        // teaching `change archive`, the one path past every one of them.
        // What the archive will refuse, named here (change 0281): the
        // close found it only at its last step.
        const blocked = safely(() => checkTransition(projectRoot, path.join(changesDir, id), "archive", { closeAttests: true }).blockers) ?? [];
        // And what its coverage step refuses (change 0300): `next` sent an
        // agent to a close that stopped at coverage, then sent it again.
        const gaps = safely(() => closeCoverageGaps(projectRoot, path.join(changesDir, id))) ?? [];
        const reasons = blocked.map((b) => b.message);
        if (gaps.length > 0) {
          const files = [...new Set(gaps.map((g) => g.spec))].join(", ");
          reasons.push(`its coverage step stops at ${gaps.map((g) => `${g.cap} #${g.n}`).join(", ")} — the criteria it writes need a cited proof (a test, a signed-off [manual] check), or the spec declares "Implementation: planned — <why>" (only planned defers a proof — partial and implemented ask for it); edit ${files}`);
        }
        actions.push(action({
          id: "change-archive-pending",
          command: "close",
          args: [id],
          gate: "archive",
          runnable: gaps.length === 0,
          why: reasons.length > 0
            ? `applied but not archived — ${blocked.length > 0 ? "the archive refuses it: " : ""}${reasons.join("; ")}`
            : "applied but not archived",
        }));
        continue;
      }
      // A plan on a high-risk capability waits for a person (change 0376):
      // said before the tasks, which the tick refuses until then.
      const approval = safely(() => approvalState(projectRoot, path.join(changesDir, id)));
      if (approval && approval.needed && !approval.approved) {
        actions.push(action({
          id: "change-awaiting-approval",
          why: `${id} touches ${approval.capabilities.join(", ")} (Risk: high) and ${approval.stale ? "its plan changed since it was approved" : "its plan has not been approved"} — write the plan (delta, task cards), then stop: a person reads it and runs \`doctrina change approve ${id}\` in a terminal; the tick and the close refuse until then`,
        }));
        continue;
      }
      const tasksPath = path.join(changesDir, id, "tasks.md");
      const progress = isFile(tasksPath) ? checklistProgress(read(tasksPath)) : { total: 0, done: 0, open: [], placeholders: 0 };
      const unchecked = progress.total - progress.done;
      if (progress.placeholders > 0) {
        // Scaffold boxes are not open work (third audit, change 0234): "complete 3
        // open tasks" sent an agent to do work no one had written down.
        actions.push(action({
          id: "change-tasks-unwritten",
          command: "work",
          args: ["--resume", id],
          why: `write the ${unchecked} open task${unchecked === 1 ? "" : "s"} in .doctrina/changes/${id}/tasks.md first — ${progress.placeholders === unchecked ? (unchecked === 1 ? "it is" : "all are") : `${progress.placeholders} are`} still the scaffold's placeholder${progress.placeholders === 1 ? "" : "s"}, and the delta with them`,
        }));
        continue;
      }
      if (unchecked > 0) {
        // Deliberately NOT runnable, and deliberately without a command:
        // the only thing that clears this is doing the work. `change tick`
        // would tick the box, which is the dishonesty every gate here
        // exists to prevent.
        // Which one is released (change 0359): an open task whose After
        // tasks are ticked; the ones waiting are named, so nobody starts
        // a test of what does not exist yet.
        const tasksFile = path.join(changesDir, id, "tasks.md");
        const boxes = isFile(tasksFile) ? taskBoxes(read(tasksFile)) : [];
        const open = boxes.filter((b) => !b.checked && !b.placeholder);
        const released = open.filter((b) => waitingOn(boxes, b).length === 0);
        const held = open.filter((b) => waitingOn(boxes, b).length > 0);
        const order = held.length === 0 ? ""
          : ` — released: ${released.length ? released.map((b) => `task ${b.ordinal}`).join(", ") + ` (\`doctrina change card ${id}\`)` : "none"}; waiting: ${held.map((b) => `task ${b.ordinal} after ${waitingOn(boxes, b).join(", ")}`).join("; ")}`;
        actions.push(action({
          id: "change-tasks-open",
          why: `complete ${unchecked} open task${unchecked === 1 ? "" : "s"} in .doctrina/changes/${id}/tasks.md${order}`,
        }));
        continue;
      }
      const deltas = walk(path.join(changesDir, id, "specs")).filter((p) => p.endsWith("delta.md"));
      if (deltas.length > 0) {
        actions.push(action({
          id: "change-apply-ready",
          command: "change check",
          args: [id],
          gate: "structure",
          runnable: true,
          why: `tasks done, ${deltas.length} delta${deltas.length === 1 ? "" : "s"} ready${verificationNote(proposalPath)}`,
          text: `doctrina change check ${id}, then doctrina close ${id} — ` +
            `tasks done, ${deltas.length} delta${deltas.length === 1 ? "" : "s"} ready${verificationNote(proposalPath)}`,
        }));
      } else {
        actions.push(action({
          id: "change-deltas-missing",
          command: "close",
          args: [id],
          why: `add spec deltas under .doctrina/changes/${id}/specs/, or close it as metadata-only`,
          text: `add spec deltas under .doctrina/changes/${id}/specs/, ` +
            `or close it as metadata-only: doctrina close ${id}`,
        }));
      }
    }
  }

  // A delivery open on this repository (second audit, change 0233). `prime`
  // named it, `next` did not: after the close of this repository's part,
  // "Next: doctrina next" answered with this project's own chores, and the
  // planner lost the delivery that was still going on at the workspace.
  let inWorkspace = null;
  try {
    inWorkspace = projectWorkspaceLine(projectRoot);
  } catch {
    inWorkspace = null;
  }
  for (const d of inWorkspace?.deliveries ?? []) {
    if (d.changes.length === 0) {
      actions.push(action({
        id: "delivery-change-missing",
        why: `delivery ${d.id} is routed to this repository and has no change here yet`,
        text: `doctrina work ${qarg(d.title)} --delivery ${d.id} — delivery ${d.id} is routed to this repository and has no change here yet`,
      }));
    } else if (d.open === 0) {
      actions.push(action({
        id: "delivery-continues-at-workspace",
        severity: "advisory",
        why: `this repository's part of delivery ${d.id} is closed; the delivery goes on at the workspace`,
        text: `${cdThen(inWorkspace?.dir ?? "", "doctrina next")} — this repository's part of delivery ${d.id} is closed; the delivery goes on at the workspace`,
      }));
    }
  }

  // ADRs stuck in proposed need a human decision; accepted-but-bare ADRs are
  // the rot the review flagged — a decision with nothing behind it (no Evidence,
  // no Landed) is drift waiting to be superseded. Surface the proposed ones
  // first (a pending decision blocks more than a missing stamp).
  const adrDir = path.join(projectRoot, ".doctrina", "decisions");
  /** @type {Action[]} */
  const landNudges = [];
  const isBareValue = (v) => {
    const t = (v ?? "").trim();
    return t === "" || t === "—" || t === "-";
  };
  for (const f of walk(adrDir)) {
    if (!f.endsWith(".md")) continue;
    const m = path.basename(f).match(/^(\d{4})-/);
    if (!m) continue;
    const text = read(f);
    const status = listHeader(text, "Status");
    if (status && status.toLowerCase() === "proposed") {
      // Accepting a decision is the human's call, not a step to automate:
      // `runnable` stays false however mechanical the header edit is.
      actions.push(action({
        id: "adr-proposed",
        command: "decision accept",
        args: [m[1]],
        why: `ADR ${m[1]} is still proposed`,
        text: `review ADR ${m[1]} (${relPath(projectRoot, f)}): doctrina decision accept ${m[1]}, or supersede it`,
      }));
    } else if (status && status.toLowerCase() === "accepted") {
      // Bare only when BOTH anchors are empty (Evidence header present-but-bare
      // and no Landed stamp). An ADR that opts out of Evidence entirely
      // (header absent) is not nagged.
      const evidence = listHeader(text, "Evidence");
      const landed = listHeader(text, "Landed");
      if (evidence !== null && isBareValue(evidence) && isBareValue(landed)) {
        landNudges.push(action({
          id: "adr-unproven",
          command: "decision land",
          args: [m[1]],
          severity: "advisory",
          why: `nothing proves ADR ${m[1]}`,
          text: `record what proves ADR ${m[1]}: cite its **Evidence:**, or once it ships, doctrina decision land ${m[1]}`,
        }));
      }
    }
  }
  for (const n of landNudges) actions.push(n);

  // No procedural memory captured yet, but the history shows a fix-shaped
  // change — exactly the lesson a skill exists to keep from being relearned
  // (review §5: the change-0003 "tolerate LLM code fences" case). One gentle
  // nudge, only when skills are empty, so it never nags a project that opted in.
  const skillNudge = suggestSkillCapture(projectRoot);
  if (skillNudge) actions.push(skillNudge);

  // GATE SIGNALS. `next` used to answer "no open work" over a tree where
  // `doctor` reported five findings with a named remedy each: it knew the
  // change/ADR/index/intake/runtime/skill lifecycle and nothing about whether
  // the gates were satisfied. The command whose entire job is to answer "what
  // now?" was the one that said "nothing" (second audit).
  //
  // Change 0037 unified the views so they could not disagree; this is that
  // unification finally reaching `next`. Same collections, same numbers — the
  // only difference is that a view REPORTS and an action RECOMMENDS.
  // The gates measure capabilities, so they say nothing before any exists. A
  // freshly initialised project must be told to run `intake`, not to write
  // acceptance criteria for capabilities it has not named yet — three tidy
  // recommendations ahead of the one that matters is the noise this whole
  // change exists to remove.
  const hasSpecs = specCapabilities(projectRoot).length > 0;

  const cov = hasSpecs ? (gates.coverage ?? safely(() => coverageSummary(projectRoot))) : null;
  if (cov) {
    if (cov.totalDangling > 0) {
      actions.push(action({
        id: "coverage-dangling",
        command: "coverage",
        gate: "coverage",
        why: `${cov.totalDangling} acceptance criterion(s) cite evidence missing on disk`,
      }));
    } else if (cov.totalCriteria > 0 && cov.totalCovered + cov.totalDeferred < cov.totalCriteria) {
      // Where doctor warns, next recommends (change 0278): criteria with no
      // linked proof are debt doctor reports as coverage below 100%. The
      // template no longer cites a placeholder, so this is no longer hidden
      // behind a "dangling" one.
      const open = cov.totalCriteria - cov.totalCovered - cov.totalDeferred;
      actions.push(action({
        id: "coverage-unproven",
        command: "coverage",
        gate: "coverage",
        severity: "advisory",
        why: `${open} acceptance criterion(s) have no linked proof yet — cite the test that proves each; until then they are visible debt, and a close gates only the criteria its change writes`,
      }));
    } else if (cov.totalCriteria === 0) {
      actions.push(action({
        id: "coverage-none",
        command: null,
        gate: "coverage",
        severity: "advisory",
        why: "no acceptance criteria declared yet — nothing proves any capability",
        text: "write acceptance criteria with cited evidence — no capability is proven yet " +
          "(`doctrina coverage` reports them once they exist)",
      }));
    }
  }

  const tr = hasSpecs ? (gates.trace ?? safely(() => traceSummary(projectRoot))) : null;
  if (tr) {
    if (tr.dropped > 0) {
      actions.push(action({
        id: "trace-dropped",
        command: "trace",
        gate: "trace",
        why: `${tr.dropped} product intent anchor(s) are realized by no spec`,
      }));
    } else if (tr.anchors === 0 && !everySpecAnswersRealizes(projectRoot)) {
      // Answerable (change 0287): an intake that states no success
      // criterion leaves nothing to tag, and the recommendation stayed first
      // in every next and prime. Once each spec says "Realizes: n/a — <why>",
      // the question has its answer.
      actions.push(action({
        id: "trace-no-anchors",
        command: null,
        gate: "trace",
        severity: "advisory",
        why: "no intent anchors declared in product.md, so nothing traces to product intent",
        text: 'tag product.md success criteria as "- [SC1] ..." and cite them with ' +
          "**Realizes:** in each spec — nothing traces to product intent yet (when the intake " +
          'states no success criterion, write "**Realizes:** n/a — <why>" in each spec)',
      }));
    }
  }

  // An active spec still `planned` with no note is an inventory claim: the
  // document says the capability is current and the axis says nothing is built.
  const inventoryClaims = activeButUnbuilt(projectRoot);
  if (inventoryClaims.length > 0) {
    actions.push(action({
      id: "spec-inventory-claim",
      command: "spec set",
      args: [inventoryClaims[0], "--implementation", "auto"],
      gate: "validate",
      why: `${inventoryClaims.length} active spec(s) are still "planned" with no note ` +
        `(${inventoryClaims.slice(0, 3).join(", ")})`,
    }));
  }

  // The build gate undeclared is the quietest failure of all: `close` skips
  // step 7 and every change ships without the project's own tests ever running.
  const verify = hasSpecs ? (gates.verify ?? readVerifyState(projectRoot)) : { configured: true, invalid: false };
  if (verify.invalid) {
    actions.push(action({
      id: "verify-invalid",
      command: null,
      gate: "verify",
      why: ".doctrina/verify.json is not valid JSON, so the build gate cannot run",
      text: "fix .doctrina/verify.json — it is not valid JSON, so `doctrina verify` " +
        "and the close's build gate cannot run",
    }));
  } else if (!verify.configured) {
    actions.push(action({
      id: "verify-unconfigured",
      command: "verify",
      args: ["--init"],
      gate: "verify",
      // NOT runnable, though the command is one call: `verify --init` writes a
      // fail-closed placeholder that a person still has to replace with the
      // project's real commands, so running it unattended is not the whole of
      // what the action asks for. Marking it runnable in change 0064 was a
      // mistake — `next --run` picked it, found no runner registered, and
      // errored where it should have said the next step needs a person.
      why: "no .doctrina/verify.json — the close skips its build gate entirely",
    }));
  }

  // A failure that stopped two changes or more (change 0367): the strongest
  // fix that fits, before it stops a third.
  for (const g of openRecurring(projectRoot).slice(0, 3)) {
    actions.push(action({
      id: "recurring-failure",
      why: `the same failure stopped ${g.changes.length} changes (${g.changes.join(", ")}): "${g.example.slice(0, 120)}" — make it a test that fails on it, else a verify check, else a rule in .doctrina/rules.json, else a skill; then record it: \`doctrina metrics --failures --resolve ${g.key} --by test:<path>\` (or --skip "<why nothing will be done>")`,
    }));
  }

  return actions;
}

// Return a single skill-capture nudge, or null. Fires only when no skill has
// been written yet (skills/ holds nothing but .gitkeep) AND the archive shows a
// fix-shaped change whose lesson is the textbook case for a skill. Deterministic
// pattern match on the archived folder name — a hint, never a decision (ADR 0005).

function suggestSkillCapture(projectRoot) {
  const skillsDir = path.join(projectRoot, ".doctrina", "skills");
  if (isDir(skillsDir)) {
    const hasSkill = walk(skillsDir).some((f) => f.endsWith(".md"));
    if (hasSkill) return null; // opted in already — never nag
  }
  const archiveDir = path.join(projectRoot, ".doctrina", "changes", "archive");
  if (!isDir(archiveDir)) return null;
  for (const name of readdirSync(archiveDir).sort()) {
    if (!isDir(path.join(archiveDir, name))) continue;
    const id = name.replace(/^\d{4}-\d{2}-\d{2}-/, "");
    if (FIX_SHAPED.test(id)) {
      return action({
        id: "skill-capture",
        command: "skill new",
        args: ["<slug>"],
        severity: "advisory",
        why: "a past fix went uncaptured and no skill exists yet",
        text: `capture a skill from past fixes (e.g. "${id}"): doctrina skill new <slug> — ` +
          `on-demand procedural memory so the next agent does not relearn it (none exist yet)`,
      });
    }
  }
  return null;
}

// A collector that throws is a finding for `validate` to make, never a reason
// for `next` to fall over — the same posture the runtime block above takes.
function safely(fn) {
  try {
    return fn();
  } catch {
    return null;
  }
}

// Whether the project declares its build gate. Deliberately the same three
// states `doctor` reports — configured, absent, invalid — read the same way.
function readVerifyState(projectRoot) {
  const p = path.join(projectRoot, ".doctrina", "verify.json");
  if (!isFile(p)) return { configured: false, invalid: false };
  try {
    const cfg = JSON.parse(read(p));
    return { configured: Array.isArray(cfg?.checks) && cfg.checks.length > 0, invalid: false };
  } catch {
    return { configured: false, invalid: true };
  }
}

// Active capability specs whose Implementation is still a bare "planned".
// A note after the value ("planned — backend deferred to Q3") is the declared
// gap and is left alone, exactly as `validate` leaves it alone.
function specCapabilities(projectRoot) {
  const specsDir = path.join(projectRoot, ".doctrina", "specs");
  if (!isDir(specsDir)) return [];
  return readdirSync(specsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && isFile(path.join(specsDir, e.name, "spec.md")))
    .map((e) => e.name)
    .sort();
}

function activeButUnbuilt(projectRoot) {
  const specsDir = path.join(projectRoot, ".doctrina", "specs");
  const out = [];
  for (const cap of specCapabilities(projectRoot)) {
    const entry = { name: cap };
    const file = path.join(specsDir, entry.name, "spec.md");
    const text = read(file);
    const status = (specHeader(text, "Status") ?? "").toLowerCase();
    const impl = (specHeader(text, "Implementation") ?? "").trim();
    if (status !== "active") continue;
    if (impl.toLowerCase() === "planned") out.push(entry.name);
  }
  return out.sort();
}

/**
 * The proposal's unmet Verification boxes, as a clause (change 0281): the
 * archive refuses them, so "ready" has to say so.
 * @param {string} proposalPath
 */
function verificationNote(proposalPath) {
  if (!isFile(proposalPath)) return "";
  const v = checklistProgress(read(proposalPath), { section: "Verification" });
  const open = v.total - v.done;
  return open > 0 ? ` — and ${open} Verification item${open === 1 ? "" : "s"} in proposal.md to prove and tick before the archive` : "";
}

/**
 * Every spec answers Realizes with "n/a — <why>" (change 0287): there is
 * no product anchor to trace to, on purpose.
 * @param {string} projectRoot
 */
function everySpecAnswersRealizes(projectRoot) {
  const caps = specCapabilities(projectRoot);
  if (caps.length === 0) return false;
  return caps.every((cap) => {
    const p = path.join(projectRoot, ".doctrina", "specs", cap, "spec.md");
    const v = isFile(p) ? (specHeader(read(p), "Realizes") ?? "") : "";
    return /^n\/a\b/i.test(v.trim());
  });
}
