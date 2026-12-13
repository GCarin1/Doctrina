// @ts-check
import path from "node:path";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { git, GIT_STATE } from "./git.js";

// APPROVAL BY RISK (change 0366, plan item 1.4).
//
// The same rite applied to fixing a typo and to changing authentication.
// Approving everything teaches approving without reading; a few approvals in
// the right places get real attention. A spec declares `**Risk:** high`
// (risk is declared, never inferred from a file name); a change whose deltas
// touch such a capability needs `doctrina change approve <id>` — run by a
// person at a terminal — before its tasks are ticked or it is closed. The
// approval fixes the FINGERPRINT of the plan: the cards (box state aside),
// the scope additions and the deltas. When the plan changes, the approval
// falls. Kept in the change's receipts.json beside the receipts.
//
// Node's own modules only: the agent hook asks this before a write.

const RECEIPTS = "receipts.json";

/** Whether a spec's text declares `**Risk:** high`. */
export const declaresHigh = (/** @type {string} */ spec) => /^\*\*Risk:\*\*\s*high\b/im.test(spec);

/** Whether the spec on disk declares its capability high-risk. */
export function workingRiskHigh(/** @type {string} */ projectRoot, /** @type {string} */ capability) {
  const spec = path.join(projectRoot, ".doctrina", "specs", capability, "spec.md");
  return existsSync(spec) && declaresHigh(readFileSync(spec, "utf8"));
}

/**
 * The declared risk of a capability: "high", or "normal" when the header is
 * absent or says so. The HIGHER of the spec on disk and the one committed
 * (change 0395): editing one header let a change out of its approval, with
 * nothing to show for it. A lower risk counts once it is committed, where a
 * reviewer reads it. Git is asked only when the spec on disk is not high.
 */
export function riskOf(/** @type {string} */ projectRoot, /** @type {string} */ capability) {
  if (workingRiskHigh(projectRoot, capability)) return "high";
  const head = git(projectRoot, ["show", `HEAD:./.doctrina/specs/${capability}/spec.md`]);
  return head.state === GIT_STATE.OK && declaresHigh(head.stdout) ? "high" : "normal";
}

/** Whether a delta declares its capability high-risk: the spec it adds, or a set-header it applies. */
const raisesRisk = (/** @type {string} */ delta) => /^(?:\*\*Risk:\*\*|set-header\s+Risk:)\s*high\b/im.test(delta);

/** The high-risk capabilities a change's deltas touch, the ones they declare high themselves included. */
export function highRiskOf(/** @type {string} */ projectRoot, /** @type {string} */ changeDir) {
  const specs = path.join(changeDir, "specs");
  const caps = existsSync(specs) ? readdirSync(specs).filter((cap) => existsSync(path.join(specs, cap, "delta.md"))) : [];
  return caps.filter((cap) => riskOf(projectRoot, cap) === "high" || raisesRisk(readFileSync(path.join(specs, cap, "delta.md"), "utf8")));
}

function receiptsData(/** @type {string} */ changeDir) {
  try { return JSON.parse(readFileSync(path.join(changeDir, RECEIPTS), "utf8")); } catch { return {}; }
}

/** The plan's fingerprint: the cards with their box state blanked, the scope additions, every delta. */
export function planFingerprint(/** @type {string} */ changeDir) {
  const h = createHash("sha256");
  const tasks = path.join(changeDir, "tasks.md");
  if (existsSync(tasks)) h.update(readFileSync(tasks, "utf8").replace(/\r\n/g, "\n").replace(/^(\s*[-*+]\s+)\[[xX]\]/gm, "$1[ ]"));
  h.update("\u0000scope\u0000" + JSON.stringify((receiptsData(changeDir).scope ?? []).map((/** @type {any} */ a) => [a.path, a.reason])));
  const specs = path.join(changeDir, "specs");
  if (existsSync(specs)) {
    for (const cap of readdirSync(specs).sort()) {
      const d = path.join(specs, cap, "delta.md");
      if (existsSync(d)) h.update(`\u0000${cap}\u0000` + readFileSync(d, "utf8").replace(/\r\n/g, "\n").replace(/<!-- doctrina:applied-deltas[\s\S]*?-->/g, ""));
    }
  }
  return h.digest("hex");
}

/**
 * Whether the change needs a person's approval, and whether it has a valid one.
 * @returns {{ needed: boolean, capabilities: string[], approved: boolean, stale: boolean, at: string | null }}
 */
export function approvalState(/** @type {string} */ projectRoot, /** @type {string} */ changeDir) {
  const capabilities = highRiskOf(projectRoot, changeDir);
  const a = receiptsData(changeDir).approval;
  if (capabilities.length === 0) return { needed: false, capabilities, approved: false, stale: false, at: null };
  const fp = planFingerprint(changeDir);
  const approved = Boolean(a && a.fingerprint === fp);
  return { needed: true, capabilities, approved, stale: Boolean(a && !approved), at: a?.at ?? null };
}

/** The refusal line for a change that needs approval and lacks a valid one, or null. */
export function approvalRefusal(/** @type {string} */ projectRoot, /** @type {string} */ changeDir, /** @type {string} */ id) {
  const s = approvalState(projectRoot, changeDir);
  if (!s.needed || s.approved) return null;
  return `${id} touches ${s.capabilities.length === 1 ? "a high-risk capability" : "high-risk capabilities"} (${s.capabilities.join(", ")}) and ` +
    (s.stale ? "its plan changed since it was approved — the approval fell" : "its plan has not been approved") +
    ` — a person reads the plan and runs \`doctrina change approve ${id}\` in a terminal`;
}

/** Record a person's approval of the plan as it is now. */
export function recordApproval(/** @type {string} */ changeDir) {
  const data = receiptsData(changeDir);
  data.approval = { fingerprint: planFingerprint(changeDir), at: new Date().toISOString() };
  writeFileSync(path.join(changeDir, RECEIPTS), JSON.stringify({ ...data, tasks: data.tasks ?? {} }, null, 2) + "\n");
}
