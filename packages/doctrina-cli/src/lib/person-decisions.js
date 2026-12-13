// @ts-check
import path from "node:path";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { FINDINGS, missingReviewRefusal, readFindings } from "./adversarial-review.js";
import { approvalRefusal, planFingerprint } from "./risk-approval.js";
import { stoppedTasks } from "./task-receipts.js";

// WHAT --force DOES NOT WAIVE (change 0394, ADR 0046).
//
// A gate can be a fact a tool checks (a box unticked, a doc missing) or a
// decision that belongs to a person: the plan of a high-risk capability, its
// adversarial review, a confirmed finding, a task stopped after repeated
// failures. `--force` waives the first kind and records the gap. It used to
// waive the second too, so an agent closed an unapproved high-risk change
// with one flag and the dossier said no approval was required.
//
// A decision is settled by the command that records it (`change approve`,
// the review, `change unblock`) or by an EXCEPTION: `--force --reason
// "<why>"`, typed by a person in an interactive terminal, kept in the
// change's receipts.json and named in the ledger and the dossier. Like the
// approval, an exception holds for the plan it was given on.

const RECEIPTS = "receipts.json";

/** @typedef {"approval" | "review" | "stopped" | "findings"} DecisionPoint */
/** @typedef {{ point: DecisionPoint, message: string, short: string }} PendingDecision */
/** @typedef {{ points: DecisionPoint[], reason: string, at: string, plan: string }} Exception */

function receiptsData(/** @type {string} */ changeDir) {
  try { return JSON.parse(readFileSync(path.join(changeDir, RECEIPTS), "utf8")); } catch { return {}; }
}

function saveReceipts(/** @type {string} */ changeDir, /** @type {any} */ data) {
  writeFileSync(path.join(changeDir, RECEIPTS), JSON.stringify({ ...data, tasks: data.tasks ?? {} }, null, 2) + "\n");
}

/** The exceptions a person recorded on this change, whatever plan they were given on. */
export function readExceptions(/** @type {string} */ changeDir) {
  const list = receiptsData(changeDir).exceptions;
  return /** @type {Exception[]} */ (Array.isArray(list) ? list : []);
}

/** Record a person's exception for the points named, on the plan as it is now. */
export function recordException(/** @type {string} */ changeDir, /** @type {DecisionPoint[]} */ points, /** @type {string} */ reason) {
  const data = receiptsData(changeDir);
  data.exceptions = [...readExceptions(changeDir), { points, reason, at: new Date().toISOString(), plan: planFingerprint(changeDir) }];
  saveReceipts(changeDir, data);
}

const findingsHash = (/** @type {string} */ changeDir) => {
  const file = path.join(changeDir, FINDINGS);
  return existsSync(file) ? createHash("sha256").update(readFileSync(file, "utf8").replace(/\r\n/g, "\n")).digest("hex") : null;
};

/** Keep what running the review's reproductions gave, for an archive that does not run them. */
export function recordFindingsRun(/** @type {string} */ changeDir, /** @type {number} */ confirmed) {
  const file = findingsHash(changeDir);
  if (!file) return;
  saveReceipts(changeDir, { ...receiptsData(changeDir), findings: { file, confirmed, at: new Date().toISOString() } });
}

/** Whether a recorded exception covers a point on the plan as it is now. */
export function isExcepted(/** @type {string} */ changeDir, /** @type {DecisionPoint} */ point) {
  const given = readExceptions(changeDir).filter((e) => e.points?.includes(point));
  if (given.length === 0) return false;
  const plan = planFingerprint(changeDir);
  return given.some((e) => e.plan === plan);
}

/**
 * The decisions of a person this change still waits for.
 * @param {string} projectRoot
 * @param {string} changeDir
 * @param {{ closeAttests?: boolean }} [opts] closeAttests: the close runs the findings itself, so one not run yet is not pending
 * @returns {PendingDecision[]}
 */
export function pendingDecisions(projectRoot, changeDir, { closeAttests = false } = {}) {
  const id = path.basename(changeDir);
  /** @type {PendingDecision[]} */
  const out = [];
  const approval = approvalRefusal(projectRoot, changeDir, id);
  if (approval) out.push({ point: "approval", message: approval, short: "the plan of a high-risk change has no valid approval" });
  const review = missingReviewRefusal(projectRoot, changeDir, id);
  if (review) out.push({ point: "review", message: review, short: "a high-risk change has no adversarial review" });
  const stopped = stoppedTasks(changeDir);
  if (stopped.length > 0) {
    const said = stopped.map((t) => `task ${t.task} failed its Verify ${t.failures} times in a row`).join("; ");
    out.push({ point: "stopped", message: `${said} — a person decides: \`doctrina change unblock ${id} --reason "<decision>"\` in a terminal`, short: said });
  }
  if (!closeAttests) {
    const runnable = readFindings(changeDir).findings.filter((f) => f.errors.length === 0).length;
    const ran = receiptsData(changeDir).findings;
    const current = runnable > 0 && ran?.file === findingsHash(changeDir);
    if (runnable > 0 && !(current && ran.confirmed === 0)) {
      const said = current ? `${ran.confirmed} of the review's findings ${ran.confirmed === 1 ? "is" : "are"} confirmed` : `the review's ${runnable} reproduction${runnable === 1 ? " was" : "s were"} not run`;
      out.push({ point: "findings", message: `${said} — \`doctrina close ${id}\` runs them`, short: said });
    }
  }
  return out.filter((d) => !isExcepted(changeDir, d.point));
}

/**
 * Whether `--force` settles what is pending: only as a person's exception,
 * with a reason, at a terminal. `why` says what is missing when it does not.
 * @param {{ force: boolean, reason: string, interactive: boolean }} given
 * @returns {{ ok: true } | { ok: false, why: string | null }}
 */
export function exceptionGiven({ force, reason, interactive }) {
  if (!force) return { ok: false, why: null };
  if (!interactive) return { ok: false, why: "--force does not take a person's decision: it records an exception only in an interactive terminal, with --reason" };
  if (!reason.trim()) return { ok: false, why: "--force needs --reason \"<why this goes ahead without it>\" here: the exception is recorded with your reason" };
  return { ok: true };
}
