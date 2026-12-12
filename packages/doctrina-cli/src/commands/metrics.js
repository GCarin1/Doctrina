// @ts-check
import { MIN_GROUP, levelReport } from "../lib/card-levels.js";
import { LADDER, failureGroups, resolveFailure } from "../lib/failure-log.js";
import { changeOutcomes, costRecording, costReport, parseClaudeSession, readCost, recordCost, sessionKey } from "../lib/cost-ledger.js";
import path from "node:path";
import process from "node:process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { exists, isDir, isFile, read, relPath, write } from "../lib/fs-ops.js";
import { today } from "../lib/dates.js";
import { flagBool, flagString } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { EXIT } from "../lib/exit-codes.js";
import { GIT_STATE, historyState, git } from "../lib/git.js";
import { notADoctrinaProject } from "../lib/exit-codes.js";
import { USAGE_ENV, summarise } from "../lib/usage.js";
import { OPERATIONS } from "../lib/commands.js";
import { REEDIT_WINDOW_DAYS, sinceWindow, computeSnapshot, parseLog, readSeries, latestSnapshot, trend, round } from "../lib/metrics-model.js";
import { workspaceRootAt, workspaceSnapshot } from "../lib/workspace-view.js";
import { cdThen } from "../lib/shell.js";

// Local-only adoption metrics derived from git history. No network calls,
// no telemetry: the numbers stay in the repository, versioned like any
// other artifact. This is the tooling half of docs/en/validation.md.

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json", "save", "commands", "trend", "cost", "record", "failures", "levels"], string: ["since", "session", "resolve", "by", "skip"] };

export async function run(_positional, flags) {
  const projectRoot = process.cwd();
  // At the workspace root (change 0235): adoption is measured per repository;
  // the deliveries' own lead time is `delivery list`.
  const wsRoot = workspaceRootAt(projectRoot);
  if (wsRoot && !flagBool(flags, "commands", false)) {
    const snap = workspaceSnapshot(wsRoot);
    console.log(c.bold("Doctrina metrics") + c.gray(` — workspace "${snap.ws.name}"`));
    console.log("");
    console.log(`Deliveries  ${snap.open.length} open · ${snap.deliveries.length - snap.open.length} closed — lead time per delivery: ${c.cyan("doctrina delivery list")}`);
    console.log("");
    console.log("Adoption is measured in each repository:");
    for (const p of snap.projects.filter((x) => x.state !== "missing")) console.log("  " + c.cyan(cdThen(p.project.path, "doctrina metrics")));
    return EXIT.OK;
  }
  if (!exists(path.join(projectRoot, ".doctrina"))) {
    throw notADoctrinaProject();
  }
  // --commands reads the usage log rather than git history: which parts of
  // the command surface are actually reached for (M8). Separate report,
  // separate source, so it never dilutes the adoption metrics.
  if (flagBool(flags, "commands", false)) return commandUsage();
  if (flagBool(flags, "cost", false)) return costUsage(flags);
  if (flagBool(flags, "failures", false)) return failureUsage(flags);
  if (flagBool(flags, "levels", false)) return levelUsage();
  // --trend reads the SERIES of saved snapshots rather than git. The
  // snapshots are a time series versioned in the repository, and for two
  // releases the only thing that read them was a delta against the most
  // recent one (audit finding F15) — a year of measurement answering one
  // question. Reading the series is what makes the saving worth doing.
  if (flagBool(flags, "trend", false)) return printTrend(projectRoot);
  // The window is the invocation's: refused the same with or without history.
  const sinceRaw = flagString(flags, "since", "90");
  const since = sinceWindow(sinceRaw ?? "90");
  if (since === null) {
    console.error(c.red("error:") + ` --since expects a day count, a date (YYYY-MM-DD) or "<n> <unit>s ago", got "${sinceRaw}"`);
    console.error(c.gray("hint: ") + "examples: --since 30 · --since 2026-01-01 · --since \"3 months ago\"");
    return EXIT.USAGE;
  }
  const probe = git(projectRoot, ["rev-parse", "--is-inside-work-tree"]);
  // "No history yet" is a VALID state, not a failure — a brand-new project
  // is the most common state in which someone explores this command, and it
  // used to answer with a raw git plumbing error (C8). git missing entirely
  // is the one genuine ENVIRONMENT condition here.
  const history = historyState(projectRoot);
  if (!history.usable) {
    if (history.state === GIT_STATE.ABSENT) {
      console.error(c.red("error:") + ` ${history.reason} — metrics are derived from local git history`);
      return EXIT.ENVIRONMENT;
    }
    console.log(c.bold("Doctrina metrics") + c.gray(" (local git history)"));
    console.log("");
    console.log(c.gray(`no history to measure yet — ${history.reason}.`));
    console.log(c.gray("Commit some work and run this again."));
    return EXIT.OK;
  }

  const save = flagBool(flags, "save", false);

  const log = git(projectRoot, [
    "log", `--since=${since}`, "--date=unix",
    "--pretty=format:@@%H|%ct|%s", "--name-only",
  ]);
  if (log.state !== GIT_STATE.OK) {
    console.error(c.red("error:") + ` git log failed: ${log.stderr.trim()}`);
    return EXIT.ENVIRONMENT;
  }

  const commits = parseLog(log.stdout);
  console.log(c.bold("Doctrina metrics") + c.gray(` (local git history, window: ${since})`));
  console.log("");
  if (commits.length === 0) {
    console.log(c.gray("no commits in the window; nothing to measure"));
    return 0;
  }

  const snapshot = computeSnapshot(commits, since);
  printReport(snapshot);

  if (save) {
    const dir = path.join(projectRoot, ".doctrina", "metrics");
    const file = path.join(dir, `${today()}.json`);
    const previous = latestSnapshot(projectRoot, path.basename(file));
    write(file, JSON.stringify(snapshot, null, 2) + "\n", { force: true });
    console.log("");
    console.log(c.green("saved") + ` ${relPath(projectRoot, file)}`);
    if (previous) {
      console.log("");
      console.log(c.bold("Δ vs " + previous.generated + ":"));
      printDelta("revert rate", previous.revert_rate, snapshot.revert_rate);
      printDelta("fix share", previous.fix_share, snapshot.fix_share);
      printDelta(`${REEDIT_WINDOW_DAYS}-day re-edit rate`, previous.reedit_rate, snapshot.reedit_rate);
      if (typeof previous.change_adherence === "number" && typeof snapshot.change_adherence === "number") {
        printDelta("commits with a change", previous.change_adherence, snapshot.change_adherence);
      }
    }
  }
  return 0;
}

// The saved series, oldest first, with the direction each rate moved across
// the whole span. No verdict attached: a revert rate moves with team size,
// release cadence and how the window was drawn, and the CLI cannot tell an
// improvement from a quieter quarter.
function printTrend(projectRoot) {
  const series = readSeries(projectRoot);
  console.log(c.bold("Doctrina metrics") + c.gray(" — saved snapshots (.doctrina/metrics/)"));
  console.log("");
  if (series.length === 0) {
    console.log(c.gray("no saved snapshots yet — `doctrina metrics --save` writes the first."));
    return 0;
  }
  console.log(c.gray("date          commits  reverts  fix share  re-edit"));
  for (const snap of series) {
    console.log(
      `${String(snap.generated).padEnd(12)}  ${String(snap.commits ?? "—").padStart(7)}  ` +
      `${pct(snap.revert_rate).padStart(7)}  ${pct(snap.fix_share).padStart(9)}  ${pct(snap.reedit_rate).padStart(7)}`,
    );
  }
  const t = trend(series);
  if (t.rows.length === 0) {
    console.log("");
    console.log(c.gray(`one snapshot — a trend needs two. Save another with \`doctrina metrics --save\`.`));
    return 0;
  }
  console.log("");
  console.log(c.bold(`Across ${t.span} snapshots (${t.from} → ${t.to}):`));
  for (const row of t.rows) printDelta(LABELS[row.rate] ?? row.rate, row.first, row.last);
  console.log("");
  console.log(c.gray("A direction, not a verdict: these rates move with team size and cadence."));
  return 0;
}

const LABELS = {
  revert_rate: "revert rate",
  fix_share: "fix share",
  reedit_rate: `${REEDIT_WINDOW_DAYS}-day re-edit rate`,
  change_adherence: "commits with a change",
};

function printReport(s) {
  console.log(`commits                ${s.commits}`);
  console.log(`reverts                ${s.reverts} (${pct(s.revert_rate)})`);
  console.log(`fix-typed commits      ${pct(s.fix_share)} of commits (Conventional Commits "fix")`);
  console.log(`${s.reedit_window_days}-day re-edit rate     ${pct(s.reedit_rate)} of commits touch a file edited in the prior ${s.reedit_window_days} days`);
  console.log(c.gray("                       (proxy for rework — iterative work also counts)"));
  if (s.change_adherence !== null && s.change_adherence !== undefined) {
    console.log(`commits with a change  ${pct(s.change_adherence)} of ${s.code_commits} code commits touched .doctrina/changes/ or named a change`);
    console.log(c.gray("                       (workflow adherence — a one-line fix may rightly need none)"));
  }
  if (s.top_churn.length > 0) {
    console.log("");
    console.log("top churn:");
    for (const t of s.top_churn) {
      console.log(`  ${String(t.commits).padStart(4)}  ${t.file}`);
    }
  }
}

function printDelta(label, before, after) {
  if (before === undefined || after === undefined) return;
  const diff = after - before;
  const arrow = diff > 0 ? c.red(`+${pct(diff)}`) : diff < 0 ? c.green(pct(diff)) : c.gray("±0");
  console.log(`  ${label}: ${pct(before)} → ${pct(after)} (${arrow})`);
}


function pct(x) {
  if (typeof x !== "number") return "—";
  return `${(x * 100).toFixed(1)}%`;
}

// Which operations were actually invoked, from the opt-in usage log. The
// audit's charge is that some of the surface exists because it was easy to
// add rather than because anyone reaches for it (how big that surface is,
// lib/commands.js owns — a count copied into a comment only rots). This is the evidence for that argument — or against it. Zero samples
// is a CANDIDATE for cutting, never a verdict: a command used once a quarter
// and a command nobody wants look identical over one week.
function commandUsage() {
  const target = process.env[USAGE_ENV];
  if (!target) {
    console.log(c.bold("Command usage") + c.gray(" — not recording"));
    console.log("");
    console.log(c.gray("Instrumentation is off unless you ask for it. To start a sample:"));
    console.log("  " + c.cyan(`export ${USAGE_ENV}=$PWD/.doctrina/usage.jsonl`));
    console.log("");
    console.log(c.gray("One local append-only file. The operation only — never arguments,"));
    console.log(c.gray("paths, ids or prompts. No network calls, here or anywhere in the CLI."));
    console.log(c.gray("Run three real changes through it, then come back."));
    return 0;
  }
  if (!isFile(target)) {
    console.log(c.bold("Command usage") + c.gray(` — ${USAGE_ENV} set, no samples yet`));
    return 0;
  }
  const catalog = OPERATIONS.map((o) => o[0]);
  const { samples, used, unused } = summarise(read(target), catalog);
  console.log(c.bold("Command usage") + c.gray(` — ${samples} invocation${samples === 1 ? "" : "s"} recorded`));
  console.log("");
  for (const [op, n] of used) {
    console.log(`  ${String(n).padStart(5)}  ${c.cyan(op)}`);
  }
  // The cycle, read off the sample (change 0218): did a change get its read
  // and its close? A field review found `prime` and `work` used, `context`
  // and `triage` skipped. Ratios, not verdicts — one context can serve two
  // works, and a close can be retried.
  const count = (op) => used.find(([o]) => o === op)?.[1] ?? 0;
  const works = count("work");
  if (works > 0) {
    console.log("");
    console.log(c.bold("Workflow") + c.gray(` — per \`work\` (${works})`));
    console.log(`  context  ${(count("context") / works).toFixed(1)}   close  ${(count("close") / works).toFixed(1)}   prime  ${(count("prime") / works).toFixed(1)}`);
    if (count("context") < works) {
      console.log(c.gray("  fewer reads than changes: the pack is the spec, `prime` is only the state"));
    }
  }
  console.log("");
  console.log(c.gray(`${unused.length} of ${catalog.length} operations never invoked in this sample:`));
  for (let i = 0; i < unused.length; i += 4) {
    console.log("  " + c.gray(unused.slice(i, i + 4).map((o) => o.padEnd(22)).join("")));
  }
  console.log("");
  console.log(c.gray("Never-invoked is a question, not an answer. Before cutting one, ask"));
  console.log(c.gray("whether it went unused because nobody wants it or because nobody"));
  console.log(c.gray("could find it — the second is what AGENTS.md discovery fixed in 0.13."));
  return 0;
}

// `metrics --cost` (change 0364, ADR 0044): what each proven criterion
// cost, from local sources only.
function costUsage(flags) {
  const projectRoot = process.cwd();
  const sessionFile = flagString(flags, "session");
  const outcomes = changeOutcomes(projectRoot);
  let entries = readCost(projectRoot);
  if (sessionFile !== undefined) {
    if (!existsSync(sessionFile)) {
      console.error(c.red("error:") + ` no session log at ${sessionFile}`);
      return EXIT.USAGE;
    }
    const parsed = parseClaudeSession(readFileSync(sessionFile, "utf8"));
    if (parsed.measured === 0) {
      console.log(c.yellow("not measured") + ` — ${sessionFile} holds no turn with usage (${parsed.lines} line${parsed.lines === 1 ? "" : "s"} read; Claude Code's JSONL transcripts are understood)`);
      return EXIT.OK;
    }
    const at = new Date().toISOString();
    const session = sessionKey(sessionFile);
    const fresh = parsed.entries.map((e) => ({ at, source: "session", session, ...e }));
    if (flagBool(flags, "record", false)) {
      if (!recordCost(projectRoot, fresh)) console.log(c.yellow("not recorded") + " — no git directory to keep the ledger in");
      else console.log(c.green("recorded ") + `${parsed.measured} turn${parsed.measured === 1 ? "" : "s"} from the session log (numbers, model and change id only)`);
      entries = readCost(projectRoot);
    } else {
      entries = [...entries.filter((e) => e.session !== session), ...fresh];
    }
  }
  const report = costReport(entries, outcomes);
  console.log(c.bold("Cost per proven criterion") + c.gray(" — tokens (input, output and cache), from local sources only"));
  if (report.rows.length === 0) {
    console.log(c.yellow("not measured") + ` — no change has cost data (${costRecording(projectRoot) ? "recording is on; run the agent from \`doctrina ui\`, or" : "set \"cost\": \"record\" in .doctrina/config.json, or"} read a session log with \`metrics --cost --session <file> --record\`)`);
    return EXIT.OK;
  }
  for (const r of report.rows) {
    console.log(`  ${r.id.padEnd(36)} ${String(r.tokens).padStart(10)} tok  ${r.criteria ? `${String(r.perCriterion).padStart(8)} per criterion (${r.criteria})` : c.gray("no proven criterion".padStart(27))}  ${r.tasks ? `first try ${r.firstTry}/${r.tasks}` : c.gray("no run receipt")}`);
  }
  console.log("");
  for (const [lane, l] of Object.entries(report.byLane)) {
    console.log(`  ${lane.padEnd(10)} ${l.changes} change${l.changes === 1 ? "" : "s"}, ${l.tokens} tok, ${l.perCriterion === null ? "no proven criterion" : `${l.perCriterion} tok per proven criterion`}, first try ${l.tasks ? `${l.firstTry}/${l.tasks}` : "not measured"}`);
  }
  console.log(c.gray(`not measured: ${report.notMeasured} change${report.notMeasured === 1 ? "" : "s"} with no cost data${report.unattributed ? `; ${report.unattributed} tok charged to no change` : ""}`));
  return EXIT.OK;
}

// `metrics --failures` (change 0367): the failures the CLI logged, grouped;
// the recurring ones, and how each was settled.
function failureUsage(flags) {
  const projectRoot = process.cwd();
  const groups = failureGroups(projectRoot);
  const key = flagString(flags, "resolve");
  if (key !== undefined) {
    const g = groups.find((x) => x.key === key);
    const by = flagString(flags, "by");
    const skip = flagString(flags, "skip");
    if (!g) {
      console.error(c.red("error:") + ` no failure "${key}" — \`doctrina metrics --failures\` lists the keys`);
      return EXIT.USAGE;
    }
    if ((by === undefined) === (skip === undefined) || (by !== undefined && !/^(test|check|rule|skill):\S+/.test(by)) || (skip !== undefined && !skip.trim())) {
      console.error(c.red("error:") + ` --resolve takes --by test:<path> | check:<name> | rule:<id> | skill:<name>, or --skip "<why>" — one of them`);
      return EXIT.USAGE;
    }
    resolveFailure(projectRoot, g.signature, by !== undefined ? { by } : { skip: skip?.trim() });
    console.log(c.green("settled ") + `"${g.signature}" — ${by !== undefined ? `by ${by}` : `skipped: ${skip}`} (recorded in .doctrina/recurring.json)`);
    return EXIT.OK;
  }
  console.log(c.bold("Failures") + c.gray(" — logged by change tick and close, grouped by signature"));
  if (groups.length === 0) {
    console.log(c.gray("  none logged in this checkout"));
    return EXIT.OK;
  }
  for (const g of groups) {
    const state = g.resolution ? c.green(g.resolution.by ? `settled by ${g.resolution.by}` : `skipped: ${g.resolution.skip}`) : g.recurring ? c.red("RECURRING") : c.gray("once");
    console.log(`  ${g.key.padEnd(4)} ${String(g.count).padStart(3)}× in ${g.changes.length} change${g.changes.length === 1 ? "" : "s"}  ${state}`);
    console.log(c.gray(`       ${g.signature}`));
  }
  const open = groups.filter((g) => g.recurring && !g.resolution);
  if (open.length) console.log(c.yellow("next: ") + `the strongest fix first — ${LADDER.join(", ")}; then \`doctrina metrics --failures --resolve ${open[0].key} --by test:<path>\``);
  return EXIT.OK;
}

// `metrics --levels` (change 0370): which level suffices, from this
// project's own receipts.
function levelUsage() {
  const rows = levelReport(process.cwd());
  console.log(c.bold("First try by card level") + c.gray(" — tasks whose Verify passed at its first run"));
  if (rows.length === 0) {
    console.log(c.gray("  not measured — no task receipt yet (a card's Verify runs on `doctrina change tick`)"));
    return EXIT.OK;
  }
  for (const r of rows) {
    console.log(`  ${r.level.padEnd(9)} ${String(r.firstTry).padStart(4)}/${String(r.tasks).padEnd(4)} ${(r.rate * 100).toFixed(0).padStart(3)}%  ${r.suggestion ? c.yellow(r.suggestion) : c.gray(r.tasks < MIN_GROUP ? `no suggestion under ${MIN_GROUP} tasks (${r.tasks})` : "")}`);
  }
  return EXIT.OK;
}

export const help = `
Usage: doctrina metrics [--since <days|date>] [--save] [--commands]
       doctrina metrics --cost [--session <file> [--record]]
       doctrina metrics --failures [--resolve <key> --by <kind>:<ref> | --skip "<why>"]
       doctrina metrics --levels

Derive adoption metrics from LOCAL git history: commit count, revert
count and rate, Conventional-Commit fix share, top-churn files, a
${REEDIT_WINDOW_DAYS}-day re-edit proxy rate, and workflow adherence — the share of
code commits that carried a change (touched .doctrina/changes/ or named
one). No network calls; nothing leaves the repo.

Flags:
  --cost             Tokens per change, per task accepted at its first run
                     and per PROVEN criterion, by lane — from the local cost
                     ledger (the console's agent results, when
                     .doctrina/config.json sets "cost": "record"). A change
                     with no data is "not measured", never zero.
  --session <file>   With --cost, read an agent's session log (Claude Code's
                     JSONL transcript): each turn is charged to the change
                     the latest doctrina command named.
  --record           With --session, keep its totals in the ledger (in the
                     git directory; recording the same file again replaces
                     it). Only numbers, the model and the change id.
  --failures         The failures logged by change tick and close, grouped by
                     signature (ids, paths and numbers taken out); one that
                     stopped two changes is RECURRING, and next names it.
  --resolve <key>    With --failures: record how a recurring failure was
                     settled, --by test:<path> | check:<name> | rule:<id> |
                     skill:<name> (the strongest that fits, in that order),
                     or --skip "<why nothing will be done>". Kept in
                     .doctrina/recurring.json, which is versioned.
  --levels           First-try rate per card Level (light, standard, strong),
                     from the receipts; a suggestion to move a level only for
                     a group of 20 tasks or more, naming how many.
  --commands         Report which operations were actually invoked, from the
                     opt-in usage log, and how many context, close and prime
                     runs there were per work. Recording is OFF unless DOCTRINA_USAGE_LOG
                     names a file; only the operation is recorded, never
                     arguments, and nothing leaves the machine.
  --since <n|date>   Window: a day count (default 90), a calendar date
                     ("2026-01-01") or "<n> <unit>s ago" ("3 months ago").
                     Anything else is refused: git reads any text as a
                     date, so a typo would measure the wrong window.
  --save             Write .doctrina/metrics/YYYY-MM-DD.json and print the
                     deltas against the most recent prior snapshot.
  --trend            Read the saved snapshots instead of git: every snapshot
                     in date order, and the direction each rate moved across
                     the whole span (first to last, not last to previous).

This is the tooling half of the empirical A/B protocol in
docs/en/validation.md: snapshot before adopting Doctrina, snapshot each
month after, compare.
`;
