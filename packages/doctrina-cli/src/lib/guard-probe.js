// @ts-check
import path from "node:path";
import { spawnSync } from "node:child_process";
import { installedGuards } from "./adapters.js";
import { isFile } from "./fs-ops.js";
import { installsOnPath } from "./install.js";
import { USAGE_ENV } from "./usage.js";

// DOES THE DOCTRINA THE HOOK RUNS ANSWER IT (change 0398).
//
// The hook runs the `doctrina` the PATH finds, and that one may be older than
// the project. One without `guard` exits 2, which the agent reads as a
// refusal, so every tool stops. Comparing versions does not find it: a
// published build and a checkout can carry the same number. So doctor sends
// the hook a harmless call and reads what comes back.
//
// This is the one process `doctor` starts. Its other rows read the gates' own
// collectors (change 0045); no collector can say whether another binary
// answers.

/** A read of a file no project protects, in the form that always gets an answer on stdout. */
const PROBE = JSON.stringify({ hook_event_name: "beforeReadFile", file_path: "doctrina-doctor-probe.txt" });

/**
 * Ask the doctrina each installed guard hook runs. One that cannot be found
 * is left to the `cli` row, and `npx --yes` is not asked: it may download.
 * @param {string} projectRoot
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {Array<{ rel: string, runner: string, answered: boolean, why: string, fix: string }>}
 */
export function askGuards(projectRoot, env = process.env) {
  const out = [];
  const asked = new Map();
  // A probe is not a use: left in, the usage log counts a `guard` nobody ran.
  // test/doctor-in-process.test.js names this exception.
  const quiet = { ...env };
  delete quiet[USAGE_ENV];
  for (const { rel, runner } of installedGuards(projectRoot)) {
    const own = runner.startsWith("npx --no-install");
    if (runner.startsWith("npx --yes")) continue;
    const first = installsOnPath(env)[0];
    if (own ? !["doctrina", "doctrina.cmd"].some((n) => isFile(path.join(projectRoot, "node_modules", ".bin", n))) : !first) continue;
    if (!asked.has(runner)) {
      asked.set(runner, spawnSync(`${runner} guard hook --agent cursor`, { cwd: projectRoot, env: quiet, shell: true, input: PROBE, encoding: "utf8", timeout: 20000, windowsHide: true }));
    }
    const r = asked.get(runner);
    const which = own ? "the project's own" : `${first?.bin}, ${first?.version ?? "version unknown"}`;
    // What the hook itself said (change 0412): "exited 1 with no decision"
    // beside "update the CLI" sent a person with the current CLI to
    // reinstall it; the error line is the one that says what to fix.
    const said = String(r.stderr ?? "").split(/\r?\n/).map((l) => l.trim()).find((l) => l) ?? "";
    const why = r.status === 2 ? `it has no guard command (${which}), so no call is checked`
      : r.status === null ? `it did not finish (${which})`
        : `it exited ${r.status} with no decision (${which})${said ? ` — it said: ${said}` : ""}`;
    const update = own ? "npm install -D doctrina-cli@latest" : "npm install -g doctrina-cli@latest   (0.29.0 or later)";
    const rerun = `${runner} guard hook --agent cursor, given ${PROBE} on stdin, shows the whole error`;
    out.push({ rel, runner, answered: r.status === 0 && holdsDecision(r.stdout), why, fix: r.status === 2 ? update : rerun });
  }
  return out;
}

const holdsDecision = (/** @type {string} */ text) => {
  try { return typeof JSON.parse(text).permission === "string"; } catch { return false; }
};
