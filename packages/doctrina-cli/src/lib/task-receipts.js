// @ts-check
import path from "node:path";
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isFile, read } from "./fs-ops.js";
import { git, GIT_STATE, worktreeFingerprint } from "./git.js";
import { cardFields, taskBoxes } from "./task-card.js";

// TASK RECEIPTS (change 0355, ADR 0043).
//
// A task card already says how it is proven: its `Verify:` line. `change
// tick` only ticked the box — a card whose Verify always failed was ticked
// with exit 0, and "done" meant "somebody said so". Now the tick RUNS the
// Verify, ticks only on exit 0, and writes a receipt: the task, the command,
// the result, how long it took, and the fingerprint of the code it ran on.
//
// The close reads the receipts before it applies anything. A ticked task
// whose receipt is missing (ticked by hand in tasks.md), failed, names
// another command, was taken on other code, or does not match the seal kept
// outside the tree (edited by hand) has its Verify run again; a failure
// stops the close with nothing written.
//
// The seal: a hash of each receipt, kept in the git directory as the green
// verify record is (lib/verify-cache.js) — a fact about this checkout, not
// an artifact. A receipt edited in the tree no longer matches its seal; a
// fresh clone has no seals, so its close runs every Verify again. Neither is
// a signature: an agent that edits both on purpose is past what a tool in
// the same sandbox can stop (ADR 0043 says so).
//
// Three kinds of card:
//   run     `Verify: <command>` — or the first `backticked` span of the line
//   manual  `Verify: manual — <what was seen>`: a declaration, recorded as one
//   none    no Verify line: ticked as before, and counted as a claim

export const RECEIPTS_FILE = "receipts.json";
const SEALS = "doctrina-receipt-seals.json";
/** How long a Verify may run before its process tree is killed, in seconds. */
export const TICK_TIMEOUT = 300;

/**
 * What a card's Verify line asks for.
 * @param {string[]} details  the lines under the task's box
 * @returns {{ kind: "run", command: string, timeout?: number } | { kind: "manual", seen: string } | { kind: "none" }}
 */
export function verifyOf(details) {
  const fields = /** @type {Record<string, string>} */ (cardFields(details));
  const value = fields.verify;
  if (!value) return { kind: "none" };
  const manual = value.match(/^manual\b\s*(?:[—–:-]+\s*)?(.*)$/i);
  if (manual) return { kind: "manual", seen: manual[1].trim() };
  const ticked = value.match(/`([^`]+)`/);
  // `Timeout: <seconds>` on the card raises or lowers the bound, as a
  // verify.json check's "timeout" does; anything else keeps the default.
  const t = Number(fields.timeout);
  return { kind: "run", command: (ticked ? ticked[1] : value).trim(), ...(Number.isFinite(t) && t > 0 ? { timeout: t } : {}) };
}

/**
 * The fingerprint of the code a Verify runs on: the working tree minus
 * `.doctrina/` (ticking and closing move it, the code does not change).
 * @param {string} projectRoot
 * @returns {string | null}  null outside git — every receipt is then stale at the close
 */
export function codeFingerprint(projectRoot) {
  return worktreeFingerprint(projectRoot, { exclude: [".doctrina"] });
}

/**
 * @typedef {{ task: number, text: string, kind: "run" | "manual" | "none",
 *   command?: string, seen?: string, ok: boolean, exit?: number | null,
 *   timedOut?: boolean, durationMs?: number, fingerprint?: string | null, at: string }} Receipt
 */

/**
 * The receipts of a change, by task ordinal.
 * @param {string} changeDir
 * @returns {Record<string, Receipt>}
 */
export function readReceipts(changeDir) {
  const file = path.join(changeDir, RECEIPTS_FILE);
  if (!isFile(file)) return {};
  try {
    const data = JSON.parse(read(file));
    return data && typeof data.tasks === "object" && data.tasks ? data.tasks : {};
  } catch {
    return {};
  }
}

const digest = (/** @type {Receipt} */ r) => createHash("sha256").update(JSON.stringify(r)).digest("hex");

function sealPath(projectRoot) {
  const dir = git(projectRoot, ["rev-parse", "--absolute-git-dir"]);
  return dir.state === GIT_STATE.OK ? path.join(dir.stdout.trim(), SEALS) : null;
}

function readSeals(projectRoot) {
  const file = sealPath(projectRoot);
  if (!file) return /** @type {string[]} */ ([]);
  try { return JSON.parse(readFileSync(file, "utf8")); } catch { return []; }
}

/** Whether this receipt is the one this checkout's tick wrote. */
export function isSealed(projectRoot, receipt) {
  return readSeals(projectRoot).includes(digest(receipt));
}

/**
 * Record one task's receipt in the change folder, and its seal.
 * @param {string} projectRoot
 * @param {string} changeDir
 * @param {Receipt} receipt
 */
export function writeReceipt(projectRoot, changeDir, receipt) {
  const tasks = readReceipts(changeDir);
  tasks[String(receipt.task)] = receipt;
  writeFileSync(path.join(changeDir, RECEIPTS_FILE), JSON.stringify({
    $comment: "Written by `doctrina change tick` and `doctrina close` (ADR 0043): what each task's Verify ran, and on which code. Do not edit — a receipt that does not match its seal is run again.",
    tasks,
  }, null, 2) + "\n");
  const file = sealPath(projectRoot);
  if (!file) return;
  try {
    // The last few hundred seals: an old one names a receipt long archived.
    const seals = [...readSeals(projectRoot), digest(receipt)].slice(-500);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(seals) + "\n");
  } catch { /* an unsealed receipt is run again by the close, never trusted */ }
}

/**
 * Run a Verify command with a bound, killing its whole process tree when the
 * bound passes (the HANG class of `doctrina verify`, change 0348). Output is
 * streamed to `sink` as it comes and kept.
 * @param {string} command
 * @param {string} cwd
 * @param {{ timeoutMs?: number, sink?: { write(s: string): any } }} [opts]
 * @returns {Promise<{ exit: number | null, timedOut: boolean, durationMs: number, output: string }>}
 */
export function runVerify(command, cwd, { timeoutMs = TICK_TIMEOUT * 1000, sink } = {}) {
  const started = Date.now();
  return new Promise((resolve) => {
    const win = process.platform === "win32";
    let child;
    try {
      child = spawn(command, { cwd, shell: true, stdio: ["ignore", "pipe", "pipe"], detached: !win });
    } catch (err) {
      resolve({ exit: null, timedOut: false, durationMs: Date.now() - started, output: String(/** @type {Error} */ (err).message) });
      return;
    }
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        if (win) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
        else process.kill(-/** @type {number} */ (child.pid), "SIGKILL");
      } catch {
        try { child.kill("SIGKILL"); } catch { /* already gone */ }
      }
    }, timeoutMs);
    let output = "";
    for (const stream of [child.stdout, child.stderr]) {
      stream?.setEncoding("utf8");
      stream?.on("data", (chunk) => { output += chunk; sink?.write(chunk); });
    }
    child.on("error", (err) => { clearTimeout(timer); resolve({ exit: null, timedOut, durationMs: Date.now() - started, output: output + String(err.message) }); });
    child.on("close", (exit) => { clearTimeout(timer); resolve({ exit, timedOut, durationMs: Date.now() - started, output }); });
  });
}

/**
 * Why a ticked task's receipt cannot be taken as it is, or null when it can.
 * @param {string} projectRoot
 * @param {Receipt | undefined} receipt
 * @param {{ kind: string, command?: string }} verify  what the card asks now
 * @param {string | null} fingerprint  the code as it is now
 * @returns {string | null}
 */
export function staleReason(projectRoot, receipt, verify, fingerprint) {
  if (verify.kind !== "run") return null;
  if (!receipt) return "no receipt — ticked without running its Verify";
  if (!isSealed(projectRoot, receipt)) return "its receipt does not match the seal this checkout recorded (edited by hand, or written elsewhere)";
  if (receipt.kind !== "run" || receipt.command !== verify.command) return "its Verify line changed since the tick";
  if (!receipt.ok) return "its receipt records a failure";
  if (fingerprint === null || receipt.fingerprint !== fingerprint) return "the code changed since the tick";
  return null;
}

/**
 * The tasks of a change with what their Verify asks and their receipts.
 * @param {string} changeDir
 */
export function taskVerifies(changeDir) {
  const tasksFile = path.join(changeDir, "tasks.md");
  const boxes = isFile(tasksFile) ? taskBoxes(read(tasksFile)) : [];
  const receipts = readReceipts(changeDir);
  return boxes.map((b) => ({ ...b, verify: verifyOf(b.details), receipt: receipts[String(b.ordinal)] }));
}

/**
 * The close's question (change 0355): run again each ticked task whose
 * receipt cannot be taken as it is — the same command once, however many
 * tasks share it — and refresh its receipt. Returns what it ran and what
 * the ticked tasks rest on.
 * @param {string} projectRoot
 * @param {string} changeDir
 * @param {{ sink?: { write(s: string): any }, announce?: (n: number, command: string, why: string) => void }} [opts]
 */
export async function recheckReceipts(projectRoot, changeDir, { sink, announce } = {}) {
  const tasks = taskVerifies(changeDir).filter((t) => t.checked);
  const needsRun = tasks.some((t) => t.verify.kind === "run");
  const fingerprint = needsRun ? codeFingerprint(projectRoot) : null;
  /** @type {Map<string, { exit: number | null, timedOut: boolean, durationMs: number }>} */
  const ran = new Map();
  /** @type {Array<{ task: number, command: string, why: string, ok: boolean, exit: number | null, timedOut: boolean, timeout: number }>} */
  const rerun = [];
  let fresh = 0;
  for (const t of tasks) {
    if (t.verify.kind !== "run") continue;
    const why = staleReason(projectRoot, t.receipt, t.verify, fingerprint);
    if (why === null) { fresh++; continue; }
    const command = t.verify.command;
    let r = ran.get(command);
    if (!r) {
      announce?.(t.ordinal, command, why);
      r = await runVerify(command, projectRoot, { sink, timeoutMs: (t.verify.timeout ?? TICK_TIMEOUT) * 1000 });
      ran.set(command, r);
    }
    const ok = r.exit === 0 && !r.timedOut;
    writeReceipt(projectRoot, changeDir, { task: t.ordinal, text: t.text, kind: "run", command, ok, exit: r.exit, timedOut: r.timedOut, durationMs: r.durationMs, fingerprint, at: new Date().toISOString() });
    rerun.push({ task: t.ordinal, command, why, ok, exit: r.exit, timedOut: r.timedOut, timeout: t.verify.timeout ?? TICK_TIMEOUT });
  }
  return {
    fresh,
    rerun,
    failed: rerun.filter((r) => !r.ok),
    manual: tasks.filter((t) => t.verify.kind === "manual").map((t) => t.ordinal),
    unproven: tasks.filter((t) => t.verify.kind === "none").map((t) => t.ordinal),
  };
}
