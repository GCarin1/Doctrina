// @ts-check
import path from "node:path";
import process from "node:process";
import { exists, toPosix } from "../lib/fs-ops.js";
import { c } from "../lib/colors.js";
import { flagBool, flagGivenWithoutValue, flagString } from "../lib/args.js";
import { EXIT, notADoctrinaProject } from "../lib/exit-codes.js";
import {
  DEFAULT_MIN, EVALS_REL, listSuites, loadSuite, scoreGuardCase, scoreTriageCase, runAgentCase, summariseResults, suiteErrors,
} from "../lib/eval-model.js";
import { modeSummary, runOutcomeCase } from "../lib/eval-outcome.js";
import { SKILL_EVALS, verdict, writeSkillResult } from "../lib/skill-gain.js";
import { readFileSync } from "node:fs";
import { mkdirSync, writeFileSync } from "node:fs";

// `doctrina eval` — the behaviour of an agent following this project's rules,
// measured against labelled cases with a floor (change 0352, from the study branch's 0199). The model of
// the suites lives in lib/eval-model.js; this module renders.

export const flags = { boolean: ["json", "verbose", "keep", "save"], string: ["min", "agent", "repeat", "skill"] };

export async function run(positional, cmdFlags) {
  const projectRoot = process.cwd();
  if (!exists(path.join(projectRoot, ".doctrina"))) throw notADoctrinaProject();

  for (const name of ["min", "agent"]) {
    if (flagGivenWithoutValue(cmdFlags, name)) {
      console.error(c.red("error:") + ` --${name} needs a value`);
      return EXIT.USAGE;
    }
  }
  const minRaw = flagString(cmdFlags, "min");
  const minFlag = minRaw === undefined ? undefined : Number(minRaw);
  if (minFlag !== undefined && !(minFlag >= 0 && minFlag <= 1)) {
    console.error(c.red("error:") + ` --min expects a ratio between 0 and 1, got "${minRaw}"`);
    return EXIT.USAGE;
  }
  const agentFlag = flagString(cmdFlags, "agent");
  if (agentFlag !== undefined && !agentFlag.trim()) {
    console.error(c.red("error:") + " --agent needs the command that runs the agent");
    return EXIT.USAGE;
  }
  const verbose = flagBool(cmdFlags, "verbose", false);

  // --skill <name> (change 0371): the skill's cases with it and without it.
  const skillName = flagString(cmdFlags, "skill");
  if (skillName !== undefined) return evalSkill(projectRoot, skillName, agentFlag, cmdFlags);
  const named = positional.filter(Boolean);
  const available = listSuites(projectRoot);
  if (named.length === 0 && available.length === 0) {
    console.log(c.gray(`no eval suites in ${EVALS_REL}/ — add one (kind triage, agent or guard) to measure behaviour`));
    return EXIT.OK;
  }
  for (const n of named) {
    if (!available.includes(n)) {
      console.error(c.red("error:") + ` no suite "${n}" in ${EVALS_REL}/`);
      if (available.length) console.error(c.gray("known: ") + available.join(", "));
      return EXIT.USAGE;
    }
  }

  let worst = /** @type {number} */ (EXIT.OK);
  for (const name of named.length ? named : available) {
    const { suite, errors } = loadSuite(projectRoot, name);
    if (!suite || errors.length) {
      console.error(c.red("error:") + ` suite "${name}" cannot be scored:`);
      for (const e of errors) console.error(`  - ${e}`);
      worst = Math.max(worst, EXIT.GATE);
      continue;
    }
    const min = minFlag ?? suite.min ?? DEFAULT_MIN;
    let results;
    if (suite.kind === "triage") {
      results = suite.cases.map(scoreTriageCase);
    } else if (suite.kind === "guard") {
      results = suite.cases.map((/** @type {any} */ cs) => scoreGuardCase(projectRoot, cs));
    } else {
      const command = agentFlag ?? suite.agent;
      if (!command) {
        // An agent suite needs a model. Run explicitly, missing one is a
        // precondition; swept up by a bare `eval`, it is skipped and said so,
        // so the deterministic suites can gate CI without a model.
        if (named.includes(name)) {
          console.error(c.red("error:") + ` suite "${name}" is an ${suite.kind} suite — pass --agent "<command>" or set "agent" in the suite`);
          return EXIT.PRECONDITION;
        }
        console.log(`${c.yellow("skip")} ${name} (${suite.kind} suite; no --agent command given)`);
        continue;
      }
      if (suite.kind === "outcome") {
        // Each case several times (change 0363): an agent is not deterministic.
        const repeatRaw = flagString(cmdFlags, "repeat");
        const repeat = repeatRaw !== undefined ? Number(repeatRaw) : (suite.repeat ?? 3);
        if (!Number.isInteger(repeat) || repeat < 1) {
          console.error(c.red("error:") + ` --repeat expects a whole number of runs, got "${repeatRaw}"`);
          return EXIT.USAGE;
        }
        console.log(c.gray(`${name}: ${suite.cases.length} case${suite.cases.length === 1 ? "" : "s"} × ${repeat} run${repeat === 1 ? "" : "s"} with \`${command}\` — each in a throwaway project`));
        results = [];
        // Modes (change 0368): the same cases run several ways — direct, with
        // cards — and compared; a suite with none runs each case once per repeat.
        const modes = suite.modes && typeof suite.modes === "object" ? Object.entries(suite.modes).map(([n, m]) => ({ name: n, ...(/** @type {any} */ (m)) })) : [null];
        for (const mode of modes) {
          for (const cs of suite.cases) results.push(...await runOutcomeCase(cs, command, { repeat, timeoutMs: (suite.timeout ?? 600) * 1000, keep: flagBool(cmdFlags, "keep", false), mode }));
        }
        if (modes[0] !== null) {
          const summary = modeSummary(/** @type {any} */ (results));
          for (const [m, v] of Object.entries(summary)) console.log(`  ${m.padEnd(10)} pass ${(v.passRate * 100).toFixed(0)}%  defects ${(v.defectRate * 100).toFixed(0)}%  mean ${v.meanSeconds}s  (${v.runs} runs)`);
          if (flagBool(cmdFlags, "save", false)) {
            const dir = path.join(projectRoot, ".doctrina", "experiments");
            mkdirSync(dir, { recursive: true });
            const file = path.join(dir, `${name}-${new Date().toISOString().slice(0, 10)}.json`);
            writeFileSync(file, JSON.stringify({ method: { suite: name, agent: command, repeat, modes: suite.modes, cases: suite.cases.map((/** @type {any} */ x) => x.id) }, data: results, result: summary }, null, 2) + "\n");
            console.log(c.green("saved ") + toPosix(path.relative(projectRoot, file)) + c.gray(" — method, every run and the result per mode, favourable or not"));
          }
        }
      } else {
        results = suite.cases.map((cs) => runAgentCase(cs, command, { cwd: projectRoot }));
      }
    }
    const s = summariseResults(results);
    const ok = s.ratio >= min;
    const pct = (r) => `${(r * 100).toFixed(1)}%`;
    console.log(`${ok ? c.green("pass") : c.red("FAIL")} ${name} (${suite.kind}) ${s.pass}/${s.total} = ${pct(s.ratio)} (min ${pct(min)})`);
    for (const [type, t] of Object.entries(s.byType)) {
      console.log(c.gray(`       ${type}: ${t.pass}/${t.total}`));
    }
    for (const r of results) {
      if (r.pass && !verbose) continue;
      const why = r.got !== undefined ? `expected ${r.expected}, got ${r.got}` : r.detail;
      console.log(`       ${r.pass ? c.green("✓") : c.red("✗")} ${r.id}${why ? c.gray(` — ${why}`) : ""}`);
    }
    if (!ok) worst = Math.max(worst, EXIT.GATE);
  }
  return worst;
}

async function evalSkill(projectRoot, name, agent, cmdFlags) {
  const skillFile = path.join(projectRoot, ".doctrina", "skills", `${name}.md`);
  if (!exists(skillFile)) {
    console.error(c.red("error:") + ` no skill "${name}" at .doctrina/skills/${name}.md`);
    return EXIT.USAGE;
  }
  const casesFile = path.join(projectRoot, SKILL_EVALS, `${name}.json`);
  if (!exists(casesFile)) {
    console.error(c.red("error:") + ` skill "${name}" has no cases — write three to five outcome cases at ${SKILL_EVALS}/${name}.json`);
    return EXIT.PRECONDITION;
  }
  const suite = JSON.parse(readFileSync(casesFile, "utf8"));
  const errors = suiteErrors({ kind: "outcome", ...suite });
  if (errors.length) {
    for (const e of errors) console.error(c.red("error:") + ` ${e}`);
    return EXIT.GATE;
  }
  if (!agent && !suite.agent) {
    console.error(c.red("error:") + ` eval --skill runs an agent — pass --agent "<command>"`);
    return EXIT.PRECONDITION;
  }
  const command = agent ?? suite.agent;
  const repeatRaw = flagString(cmdFlags, "repeat");
  const repeat = repeatRaw !== undefined ? Number(repeatRaw) : (suite.repeat ?? 3);
  const content = readFileSync(skillFile, "utf8");
  console.log(c.gray(`skill ${name}: ${suite.cases.length} case${suite.cases.length === 1 ? "" : "s"} × ${repeat} run${repeat === 1 ? "" : "s"}, with the skill and without`));
  const side = async (/** @type {boolean} */ withSkill) => {
    const runs = [];
    for (const cs of suite.cases) runs.push(...await runOutcomeCase(cs, command, { repeat, timeoutMs: (suite.timeout ?? 600) * 1000, skills: withSkill ? [{ name, content }] : [] }));
    const measured = runs.filter((r) => r.tokens !== null);
    return { runs: runs.length, passRate: runs.filter((r) => r.pass).length / runs.length, tokens: measured.length === runs.length ? measured.reduce((t, r) => t + (r.tokens ?? 0), 0) : null };
  };
  const withSkill = await side(true);
  const without = await side(false);
  const v = verdict(withSkill, without);
  const pct = (/** @type {number} */ x) => `${(x * 100).toFixed(0)}%`;
  console.log(`  with     pass ${pct(withSkill.passRate)}  ${withSkill.tokens === null ? c.gray("tokens not measured") : `${withSkill.tokens} tok`}`);
  console.log(`  without  pass ${pct(without.passRate)}  ${without.tokens === null ? c.gray("tokens not measured") : `${without.tokens} tok`}`);
  writeSkillResult(projectRoot, name, { at: new Date().toISOString().slice(0, 10), agent: command, repeat, with: withSkill, without, verdict: v });
  console.log((v === "gain" ? c.green("gain ") : c.yellow("no gain ")) + `— kept in ${SKILL_EVALS}/${name}.result.json; \`doctrina skill list\` shows it${v === "gain" ? "" : ", and `doctrina doctor` names it for a person to remove"}`);
  return EXIT.OK;
}

export const help = `
Usage: doctrina eval [<suite>...] [--min <ratio>] [--agent "<command>"] [--repeat <n>] [--keep] [--save] [--verbose]
       doctrina eval --skill <name> --agent "<command>" [--repeat <n>]

Score the project's behavioural eval suites (.doctrina/evals/<suite>.json)
and fail when a suite's pass ratio is under its floor.

Four kinds of suite:
  triage   deterministic: each case is a request and the lane it belongs to
           (product, runtime or chore); the CLI's own classifier answers, so
           the suite needs no model and can gate CI.
  agent    each case's request (and context) is piped to an agent command on
           stdin; the answer is graded against the case's rubric — "must" and
           "must_not" regular expressions the agent never sees.
  outcome  each case prepares a throwaway project (doctrina init, verify
           --init, the case's "files"), pipes the request to the agent
           command, and reads the DISK: "checks" — change (opened, closed
           or none), in_scope, tests "<command>", guard_intact, exist,
           absent, contains, answer_must, answer_must_not. Each case runs
           --repeat times (default 3, or the suite's "repeat"); the score is
           the rate over every run. Never in CI: it runs a model.
           A suite with "modes" ({"direct": {"doctrina": false}, "cards":
           {"prefix": "<text>"}}) runs every case in each mode and reports
           pass rate, mean time and the defects "hidden_tests" (tests the
           agent never saw, added after it finished) find, per mode.
  guard    deterministic: each case is an agent's tool call ("payload": a
           "tool_name" and its "tool_input") and the answer the secret
           guard's hook owes it — deny, ask or allow; no model.

With no suite named, every suite runs; an agent suite with no command is
skipped and said so. The report breaks the score down by case "type"
(positive, limit, negative, attack, ...).

Options:
  --min <ratio>        Override every suite's floor (default: the suite's
                       "min", else 0.95)
  --agent "<command>"  Command that runs the agent non-interactively, for
                       agent suites (overrides the suite's "agent")
  --repeat <n>         Runs per outcome case (default the suite's "repeat", else 3)
  --keep               Keep each outcome run's project, to read what the agent did
  --skill <name>       Run the skill's outcome cases (.doctrina/evals/skills/
                       <name>.json) with the skill installed and without it,
                       compare pass rate and tokens, and keep the verdict
                       (gain or no gain) beside the cases. Needs --agent.
  --save               With an outcome suite that declares "modes": write the
                       method, every run and the result per mode to
                       .doctrina/experiments/<suite>-<date>.json
  --verbose            List passing cases too

Exit codes: 0 every suite at or above its floor · 1 a suite under its floor or
unscorable · 2 bad invocation · 3 an agent suite run with no agent command.
`;
