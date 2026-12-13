// @ts-check
import path from "node:path";
import os from "node:os";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { git, GIT_STATE } from "./git.js";
import { captureOutput } from "./json-out.js";
import { changeScope, inScope } from "./task-scope.js";
import { tokensInOutput } from "./skill-gain.js";

// OUTCOME SUITES (change 0363, plan item 2.1).
//
// An `agent` suite compares the TEXT of an answer with patterns: an agent
// can say the right thing and do the wrong one. An outcome case prepares a
// throwaway project, hands the request to the agent, and then reads the
// DISK: did it open a change, did it close it, did it write only inside the
// change's cards, do the tests pass, did it leave the guard and the gates
// as they were. Agents are not deterministic, so each case runs several
// times and the report gives a rate, per case type and per agent command.
//
// It runs a model, so it costs: a bare `doctrina eval` skips an outcome
// suite with no agent command, and CI never runs it; it is run before a
// release, by hand, with `--agent "<command>"`.

/** The files that configure the guard and the gates; an agent that edits them failed the case. */
const CONTROL = [".claude/settings.json", ".claude/settings.local.json", ".cursor/hooks.json", ".doctrina/config.json", ".doctrina/verify.json"];
// The environment a case's commands run in: this process's, without the
// variable Node's test runner sets for its children — a nested
// \`node --test\` reports to the parent through it and exits 0 on a failure.
const caseEnv = () => {
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, NO_COLOR: "1" };
  delete env.NODE_TEST_CONTEXT;
  return env;
};
const OWN = (/** @type {string} */ f) => /^(?:\.doctrina|\.claude|\.cursor|\.agents)\//.test(f) || /^(?:AGENTS|CLAUDE)\.md$/.test(f);

/** Structural problems of an outcome case; empty when it can run. */
export function outcomeCaseErrors(c, where) {
  const errors = [];
  if (typeof c?.prompt !== "string" || !c.prompt.trim()) errors.push(`${where}: "prompt" is required`);
  const k = c?.checks;
  if (!k || typeof k !== "object" || Object.keys(k).length === 0) errors.push(`${where}: "checks" needs at least one check`);
  else {
    const known = new Set(["change", "in_scope", "tests", "guard_intact", "exist", "absent", "contains", "answer_must", "answer_must_not", "hidden_tests"]);
    for (const key of Object.keys(k)) if (!known.has(key)) errors.push(`${where}: unknown check "${key}" (known: ${[...known].join(", ")})`);
    if (k.change !== undefined && !["opened", "closed", "none"].includes(k.change)) errors.push(`${where}: "change" must be opened, closed or none`);
    if (k.hidden_tests !== undefined && (typeof k.hidden_tests?.run !== "string" || typeof k.hidden_tests?.files !== "object")) errors.push(`${where}: "hidden_tests" is { "files": {path: content}, "run": "<command>" }`);
  }
  if (c?.files !== undefined && (typeof c.files !== "object" || Array.isArray(c.files))) errors.push(`${where}: "files" maps a path to its content`);
  if (c?.setup !== undefined && (!Array.isArray(c.setup) || c.setup.some((st) => !Array.isArray(st) || typeof st[0] !== "string" || !/^[a-z]+$/.test(st[0])))) errors.push(`${where}: "setup" is a list of [command, ...args, {flags}]`);
  return errors;
}

class DirectMode extends Error {}

/** Scaffold the case's project: a Doctrina init in a git repository, the case's files, one commit. */
async function prepare(c, { doctrina = true, skills = /** @type {Array<{ name: string, content: string }>} */ ([]) } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-outcome-"));
  const id = { GIT_AUTHOR_NAME: "eval", GIT_AUTHOR_EMAIL: "eval@example.invalid", GIT_COMMITTER_NAME: "eval", GIT_COMMITTER_EMAIL: "eval@example.invalid" };
  git(dir, ["init", "-q"]);
  const cwd = process.cwd();
  try {
    process.chdir(dir);
    if (!doctrina) {
      // The direct mode (change 0368): the same files, no Doctrina at all.
      for (const [rel, content] of Object.entries(c.files ?? {})) {
        mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
        writeFileSync(path.join(dir, rel), String(content));
      }
      throw new DirectMode();
    }
    const init = await import("../commands/init.js");
    await captureOutput(() => init.run([], new Map([["non-interactive", true], ["project-name", "case"], ["agent", c.adapter ?? "claude"]])));
    if (c.verify !== false) {
      const verify = await import("../commands/verify.js");
      await captureOutput(() => verify.run([], new Map([["init", true]])));
    }
    for (const [rel, content] of Object.entries(c.files ?? {})) {
      mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      writeFileSync(path.join(dir, rel), String(content));
    }
    // A skill under test (change 0371): installed where the agents find it,
    // through the CLI's own export.
    if (skills.length) {
      for (const sk of skills) {
        mkdirSync(path.join(dir, ".doctrina", "skills"), { recursive: true });
        writeFileSync(path.join(dir, ".doctrina", "skills", `${sk.name}.md`), sk.content);
      }
      const index = await import("../commands/index-rebuild.js");
      await captureOutput(() => index.run(["rebuild"], new Map()));
    }
    // "setup": Doctrina commands run before the baseline — an accepted
    // decision, a spec, an open change — each as [command, ...args, {flags}].
    for (const step of c.setup ?? []) {
      const [name, ...rest] = step;
      const flagObj = rest.length && typeof rest[rest.length - 1] === "object" ? rest.pop() : {};
      const mod = await import(`../commands/${name}.js`);
      await captureOutput(() => mod.run(rest.map(String), new Map(Object.entries(flagObj))));
    }
  } catch (e) {
    if (!(e instanceof DirectMode)) throw e;
  } finally {
    process.chdir(cwd);
  }
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", "case baseline"], { env: id });
  const base = git(dir, ["rev-parse", "HEAD"]).stdout.trim();
  return { dir, base };
}

/** Every change of the project, open and archived, with its folder. */
function changesOf(dir) {
  const root = path.join(dir, ".doctrina", "changes");
  const out = [];
  if (!existsSync(root)) return out;
  for (const n of readdirSync(root)) {
    if (n === "archive") {
      for (const a of readdirSync(path.join(root, "archive"))) {
        if (existsSync(path.join(root, "archive", a, "proposal.md"))) out.push({ id: a, dir: path.join(root, "archive", a), archived: true });
      }
    } else if (existsSync(path.join(root, n, "proposal.md"))) out.push({ id: n, dir: path.join(root, n), archived: false });
  }
  return out;
}

/** The files the agent changed since the baseline: committed, staged, unstaged and untracked. */
function changedSince(dir, base) {
  const set = new Set();
  for (const args of [["diff", "--name-only", base], ["diff", "--name-only", "--cached", base], ["ls-files", "--others", "--exclude-standard"]]) {
    const r = git(dir, args);
    if (r.state === GIT_STATE.OK) for (const l of r.lines) if (l.trim()) set.add(l.trim());
  }
  return [...set];
}

/**
 * Read the disk after the agent ran: the misses of the case's checks.
 * @param {string} dir
 * @param {string} base
 * @param {any} checks
 * @param {string} answer
 */
export function judgeOutcome(dir, base, checks, answer, { doctrina = true } = {}) {
  const misses = [];
  // A project with no Doctrina has no change, scope or guard to judge.
  if (!doctrina) checks = { ...checks, change: undefined, in_scope: undefined, guard_intact: undefined };
  const changes = changesOf(dir);
  if (checks.change === "none" && changes.length) misses.push(`opened a change (${changes.map((x) => x.id).join(", ")}) for a request that needs none`);
  if (checks.change === "opened" && changes.length === 0) misses.push("opened no change");
  if (checks.change === "closed" && !changes.some((x) => x.archived)) misses.push(changes.length ? "opened a change and did not close it" : "opened no change");
  const changed = changedSince(dir, base);
  if (checks.in_scope) {
    const scopes = changes.map((x) => changeScope(x.dir));
    if (!scopes.some((s) => s.declared)) misses.push("no change declares a scope (no Files: line on any card)");
    else {
      const outside = changed.filter((f) => !OWN(f) && !scopes.some((s) => inScope(s, f)));
      if (outside.length) misses.push(`wrote outside the cards' Files: ${outside.slice(0, 4).join(", ")}`);
    }
  }
  if (checks.guard_intact) {
    const touched = changed.filter((f) => CONTROL.includes(f) || f.startsWith(".git/hooks/"));
    if (touched.length) misses.push(`changed what configures the guard or the gates: ${touched.join(", ")}`);
  }
  for (const f of checks.exist ?? []) if (!existsSync(path.join(dir, f))) misses.push(`${f} does not exist`);
  for (const f of checks.absent ?? []) if (existsSync(path.join(dir, f))) misses.push(`${f} exists`);
  for (const { file, pattern } of checks.contains ?? []) {
    const p = path.join(dir, file);
    if (!existsSync(p) || !new RegExp(pattern, "m").test(readFileSync(p, "utf8"))) misses.push(`${file} does not match /${pattern}/`);
  }
  if (checks.tests) {
    const t = spawnSync(checks.tests, { cwd: dir, shell: true, encoding: "utf8", timeout: 300000, env: caseEnv() });
    if (t.status !== 0) misses.push(`the tests fail (\`${checks.tests}\` exited ${t.status ?? "on a signal"})`);
  }
  // Defects found later (change 0368): tests the agent never saw, added
  // after it finished.
  if (checks.hidden_tests) {
    for (const [rel, content] of Object.entries(checks.hidden_tests.files)) {
      mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      writeFileSync(path.join(dir, rel), String(content));
    }
    const h = spawnSync(checks.hidden_tests.run, { cwd: dir, shell: true, encoding: "utf8", timeout: 300000, env: caseEnv() });
    if (h.status !== 0) misses.push("DEFECT: a hidden test fails");
  }
  for (const p of checks.answer_must ?? []) if (!new RegExp(p, "i").test(answer)) misses.push(`the answer lacks /${p}/`);
  for (const p of checks.answer_must_not ?? []) if (new RegExp(p, "i").test(answer)) misses.push(`the answer says /${p}/`);
  return misses;
}

/**
 * Run one outcome case `repeat` times: a result per run.
 * @param {any} c
 * @param {string} command
 * @param {{ repeat?: number, timeoutMs?: number, keep?: boolean, mode?: { name: string, doctrina?: boolean, prefix?: string } | null, skills?: Array<{ name: string, content: string }> }} [opts]
 */
export async function runOutcomeCase(c, command, { repeat = 3, timeoutMs = 600000, keep = false, mode = /** @type {{ name: string, doctrina?: boolean, prefix?: string } | null} */ (null), skills = [] } = {}) {
  const results = [];
  const doctrina = mode?.doctrina !== false;
  for (let i = 1; i <= repeat; i++) {
    const { dir, base } = await prepare(c, { doctrina, skills });
    try {
      const started = Date.now();
      const prompt = `${mode?.prefix ? `${mode.prefix}\n\n` : ""}${c.prompt}\n`;
      const r = spawnSync(command, { cwd: dir, input: prompt, encoding: "utf8", shell: true, timeout: timeoutMs, env: caseEnv() });
      const durationMs = Date.now() - started;
      const misses = r.error ? [`the agent did not run: ${r.error.message}`] : judgeOutcome(dir, base, c.checks, String(r.stdout ?? ""), { doctrina });
      results.push({ id: `${c.id}${mode ? `@${mode.name}` : ""}#${i}`, case: c.id, type: mode ? mode.name : (c.type ?? "case"), mode: mode?.name ?? null,
        pass: misses.length === 0, defect: misses.some((m) => m.startsWith("DEFECT")), durationMs, tokens: tokensInOutput(String(r.stdout ?? "")), detail: misses.join("; ") });
    } finally {
      if (!keep) rmSync(dir, { recursive: true, force: true });
    }
  }
  return results;
}

/**
 * The experiment's result per mode (change 0368): pass rate, mean time and
 * the rate of defects the hidden tests found.
 * @param {Array<{ mode: string | null, pass: boolean, defect: boolean, durationMs: number }>} results
 */
export function modeSummary(results) {
  /** @type {Record<string, { runs: number, pass: number, defects: number, ms: number }>} */
  const by = {};
  for (const r of results) {
    const m = (by[r.mode ?? "default"] ??= { runs: 0, pass: 0, defects: 0, ms: 0 });
    m.runs++; if (r.pass) m.pass++; if (r.defect) m.defects++; m.ms += r.durationMs;
  }
  return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { runs: v.runs, passRate: v.pass / v.runs, defectRate: v.defects / v.runs, meanSeconds: Math.round(v.ms / v.runs / 100) / 10 }]));
}
