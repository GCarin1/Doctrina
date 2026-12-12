// @ts-check
import { HERE } from "../lib/coverage-model.js";
import path from "node:path";
import process from "node:process";
import { readdirSync } from "node:fs";
import { wantsJson } from "../lib/json-out.js";
import { spawn, spawnSync } from "node:child_process";
import { exists, isDir, isFile, read, write, relPath } from "../lib/fs-ops.js";
import { holdsNoCode, inventory } from "../lib/code-inventory.js";
import { doctrinaRunner } from "../lib/adapters.js";
import { withConsoleCli } from "../lib/agent-bridge.js";
import { fileURLToPath } from "node:url";
import { flagBool, flagString } from "../lib/args.js";
import { today } from "../lib/dates.js";
import { c } from "../lib/colors.js";
import { loadSignoffs, saveSignoffs, recordSignoff, signoffState, short, SIGNOFF_REL, declaredPaths, workingChanges } from "../lib/signoff.js";
import { EXIT, notADoctrinaProject } from "../lib/exit-codes.js";
import { collectReproducibility } from "../lib/reproducibility.js";
import { verifyFingerprint, recordGreen, recordRun, reusableGreen } from "../lib/verify-cache.js";
import { checkCapabilities, outOfScope, unknownCheckCapabilities } from "../lib/verify-scope.js";

// The build/verify gate `validate` is not. `validate` checks the shape of
// the artifact tree; it never runs the project, so a repo that does not
// compile still "passes". `verify` closes that hole: it executes the
// project-declared checks (typecheck / test / build) and fails when any
// of them fails. Doctrina is language-agnostic and ships zero runtime
// deps, so it cannot know your build — you declare it in
// `.doctrina/verify.json`, and `verify` runs exactly that, in order.

const CONFIG_REL = ".doctrina/verify.json";

// The checks run with THIS CLI's `doctrina` first on PATH (change 0285): the
// specs gate `verify --init` writes for a repository with no code calls
// `doctrina validate`, and a checkout or an npx run has no `doctrina` on
// PATH — the gate failed with "doctrina: not found".
const SELF = fileURLToPath(new URL("../index.js", import.meta.url));

// A test check that ran no test (change 0285): `node --test` over no file
// prints "# tests 0" and exits 0, and the gate went green on nothing. A
// check whose name or command says it runs tests is read for the runners'
// own words for an empty run; one that declares an "expect" block is judged
// by that instead.
const TEST_NAME = /\b(?:unit|e2e|integration)?[-_ ]?tests?\b/i;
const TEST_RUN = /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test\b|\s--test\b|\bpytest\b|\bjest\b|\bvitest\b|\bmocha\b|\bgo test\b|\bcargo test\b/;
const EMPTY_TEST_RUN = /^\s*(?:#|ℹ)\s*tests 0\s*$|\b0 passing\b|^No tests found|\bno tests? (?:to run|ran|were run)\b|\bRan 0 tests\b|\bcollected 0 items\b|\b0 tests? (?:passed|run|executed)\b/im;


// The bound `verify --init` writes on every check it seeds (change 0348):
// a runner left waiting on a port or a prompt held the gate open for good,
// and a bound only an expert declares is one nobody declares (the branch
// comparison of round 8: opt-in timeouts were never written).
const DEFAULT_TIMEOUT = 300;

const STARTER = {
  $comment:
    "doctrina verify runs each check below, in order, through your shell. " +
    "Replace the example with your real typecheck/test/build commands. A " +
    "non-zero exit fails the gate. This file is the project's executable " +
    "definition of 'the code actually works'. A check may add an \"expect\" " +
    "block — {\"fail_if_output_matches\": \"<regex>\"} and/or " +
    "{\"require_output_matches\": \"<regex>\"} — so that a run which exits 0 " +
    "having executed NOTHING fails the gate instead of passing it.",
  checks: [
    { name: "example", run: "exit 1", timeout: DEFAULT_TIMEOUT },
  ],
};

// A repository with no code (change 0277): "the code actually works" has
// nothing to run, and the example that exits 1 left such a project unable
// to close a change. Its gate is the specs themselves.
const NO_CODE_COMMENT =
  "doctrina verify runs each check below, in order, through your shell. " +
  "This repository holds no code, so its gate checks the specs themselves: " +
  "validate (structure, EARS, index) and clarify (vague words). Add a check " +
  "here the day the repository gains code, tests or a docs build.";

const SEEDED_COMMENT =
  "doctrina verify runs each check below, in order, through your shell. " +
  "These were seeded from the project's own manifests by the code " +
  "inventory — confirm each one runs what its name says, and remove or add " +
  "checks until this file is the project's executable definition of 'the " +
  "code actually works'. A non-zero exit fails the gate. A check may add an " +
  "\"expect\" block — {\"fail_if_output_matches\": \"<regex>\"} and/or " +
  "{\"require_output_matches\": \"<regex>\"} — so that a run which exits 0 " +
  "having executed NOTHING fails the gate instead of passing it.";

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json", "clean", "force", "init", "list", "strict", "reuse", "affected"], string: ["signoff", "only"] };

export async function run(_positional, flags) {
  const projectRoot = process.cwd();
  if (!exists(path.join(projectRoot, ".doctrina"))) {
    throw notADoctrinaProject();
  }

  // --clean is the reproducibility lint (review G4): `verify` runs the
  // declared checks against the *current* disk, so a repo that only works
  // because a previous run generated a Prisma client or built a workspace's
  // dist still passes — "verify green" ≠ "passes from a clean checkout".
  // This is the static half of that gap: it flags the footguns that make a
  // fresh `npm install` differ from the dirty machine, without doing a real
  // (slow, package-manager-specific) clean install.
  if (flagBool(flags, "clean", false)) {
    return renderReproducibility(projectRoot);
  }

  const configPath = path.join(projectRoot, CONFIG_REL);

  // --init scaffolds a starter config so the gate is one edit away.
  if (flagBool(flags, "init", false)) {
    const force = flagBool(flags, "force", false);
    if (isFile(configPath) && !force) {
      console.error(c.red("error:") + ` ${CONFIG_REL} already exists (pass --force to overwrite)`);
      return 1;
    }
    // Seeded from the code inventory when it found the project's own build
    // and test commands (change 0228): the absorb playbook says "declare the
    // build gate from the inventory's candidate commands", and the inventory
    // lists them under that heading — while --init wrote `exit 1` anyway,
    // leaving the agent to copy by hand what the CLI had just read. With no
    // candidate the starter stays fail-closed: a gate nobody declared must
    // not pass.
    // A check that belongs to one unit of a monorepo runs there (`cwd`).
    const seeded = inventory(projectRoot).checks.map((ch) => ({ name: ch.name, run: ch.command, ...(ch.cwd ? { cwd: ch.cwd } : {}), timeout: DEFAULT_TIMEOUT }));
    const inv = inventory(projectRoot);
    const noCode = seeded.length === 0 && holdsNoCode(inv);
    const runner = doctrinaRunner(projectRoot);
    // The secrets scan rides every seeded gate (change 0349): a key pasted
    // into a fixture or a config file fails the gate before it is committed.
    const secrets = { name: "secrets", run: `${runner} guard scan`, timeout: DEFAULT_TIMEOUT };
    const config = seeded.length > 0
      ? { ...STARTER, $comment: SEEDED_COMMENT, checks: [...seeded, secrets] }
      : noCode
        ? { $comment: NO_CODE_COMMENT, checks: [{ name: "specs", run: `${runner} validate`, timeout: DEFAULT_TIMEOUT }, { name: "clarity", run: `${runner} clarify --all`, timeout: DEFAULT_TIMEOUT }, secrets] }
        : { ...STARTER, checks: [...STARTER.checks, secrets] };
    write(configPath, JSON.stringify(config, null, 2) + "\n", { force: true });
    console.log(c.green("created") + ` ${CONFIG_REL}` +
      (seeded.length > 0 ? c.gray(` — seeded from the code inventory: ${seeded.map((s) => s.cwd ? `${s.run} (in ${s.cwd}/)` : s.run).join(", ")}`) : "")
      + (noCode ? c.gray(" — no code here: the gate checks the specs (validate, clarify --all)") : ""));
    // A seeded test check over no test file fails its first run as "ran no
    // test" — said now, with the example the remedy needs (change 0302).
    const testCheck = seeded.find((s) => TEST_NAME.test(s.name) || TEST_RUN.test(s.run));
    if (testCheck && inv.tests.files === 0) {
      console.log(c.yellow("note: ") + `the inventory found no test file, so "${testCheck.name}" will fail as "ran no test" until one exists — add a test, or declare what an honest run prints in that check: "expect": {"require_output_matches": "<regex>"}`);
    }
    console.log(c.gray(seeded.length > 0
      ? "Confirm each check runs what its name says (where a run could execute nothing, add to that check e.g. \"expect\": {\"require_output_matches\": \"pass [1-9]\"}), then run `doctrina verify`."
      : noCode ? "Run `doctrina verify`; add a check the day the repository gains code, tests or a docs build."
      : "Edit the `checks` array with your real commands, then run `doctrina verify`."));
    return 0;
  }

  if (!isFile(configPath)) {
    // A verify gate with nothing configured would pass vacuously — exactly
    // the false confidence this command exists to prevent. Fail loudly.
    console.error(c.red("error:") + ` no ${CONFIG_REL} — nothing to verify`);
    console.error(c.gray("hint: ") + "scaffold one with `doctrina verify --init`, then declare your typecheck/test/build commands");
    // PRECONDITION, not a gate failure: the work may be perfect; this
    // project has simply never declared a build gate. An agent reading
    // exit 1 would iterate on the code forever (C7).
    return EXIT.PRECONDITION;
  }

  let config;
  try {
    config = JSON.parse(read(configPath));
  } catch (err) {
    console.error(c.red("error:") + ` ${CONFIG_REL} is not valid JSON: ${err.message}`);
    return 1;
  }
  const checks = Array.isArray(config?.checks) ? config.checks : null;
  if (!checks) {
    console.error(c.red("error:") + ` ${CONFIG_REL} must contain a "checks" array of { name, run }`);
    return 1;
  }
  for (const ch of checks) {
    // A "manual" check is the qualitative gate (review 2026-06-27 feature #7):
    // a DoD item judged by a human/eval, recorded as a sign-off, not run as a
    // command — so it needs no `run`. Every other check still needs one.
    if (!ch || (ch.type !== "manual" && (typeof ch.run !== "string" || ch.run.trim() === ""))) {
      console.error(c.red("error:") + ` every check in ${CONFIG_REL} needs a non-empty "run" string (or "type": "manual")`);
      return 1;
    }
    // An uncompilable expectation must fail LOUDLY at config time. Skipping
    // it would leave a check that looks fail-closed and is not — the
    // failure mode this whole feature exists to remove.
    try {
      parseExpectation(ch);
    } catch (err) {
      console.error(c.red("error:") + ` check "${ch.name ?? "?"}" declares an "expect" pattern that is not a valid regular expression: ${err.message}`);
      return EXIT.USAGE;
    }
    // A timeout (change 0348) is seconds above 0: a typo would leave a check
    // that looks bounded and still holds the gate open.
    if (ch.timeout !== undefined && !(typeof ch.timeout === "number" && ch.timeout > 0)) {
      console.error(c.red("error:") + ` check "${ch.name ?? "?"}" declares "timeout": ${JSON.stringify(ch.timeout)} — it is a number of seconds above 0, e.g. "timeout": ${DEFAULT_TIMEOUT}`);
      return EXIT.USAGE;
    }
  }
  if (checks.length === 0) {
    console.error(c.red("error:") + ` ${CONFIG_REL} declares zero checks — a verify gate with no checks proves nothing`);
    return 1;
  }
  // A "capabilities" entry that names no spec would skip its check for
  // every change (change 0324): refused, naming the spec folders there are.
  const unknownCaps = unknownCheckCapabilities(projectRoot, checks);
  if (unknownCaps.length > 0) {
    for (const u of unknownCaps) console.error(c.red("error:") + ` check "${u.check}" in ${CONFIG_REL} declares "capabilities" ${u.unknown.map((x) => `"${x}"`).join(", ")} — no spec at .doctrina/specs/${u.unknown[0]}/`);
    console.error(c.gray("hint: ") + "name capabilities as their spec folders (`doctrina spec list`), or remove the entry — a check with no \"capabilities\" runs for every change");
    return EXIT.USAGE;
  }

  // Sign-off store for manual checks. Since change 0039 a record carries what
  // it covered and the commit it covered it at, so the signature can expire
  // (lib/signoff.js); a pre-expiry record is read unchanged and reported as
  // unverifiable rather than silently trusted.
  const signoffs = loadSignoffs(projectRoot);

  // --signoff "<name>=<note>" records a manual check's human/eval sign-off
  // (date stamped today) and exits. The name must be a declared manual check.
  const signoffArg = flagString(flags, "signoff");
  if (signoffArg !== undefined) {
    const eq = String(signoffArg).indexOf("=");
    const name = (eq >= 0 ? signoffArg.slice(0, eq) : signoffArg).trim();
    const note = eq >= 0 ? signoffArg.slice(eq + 1).trim() : "";
    const target = checks.find((ch) => (ch.name ?? "") === name && ch.type === "manual");
    if (!target) {
      console.error(c.red("error:") + ` no manual check named "${name}" in ${CONFIG_REL}`);
      const manualNames = checks.filter((ch) => ch.type === "manual").map((ch) => ch.name);
      console.error(c.gray("hint: ") + (manualNames.length
        ? `manual checks: ${manualNames.join(", ")}`
        : `add one: { "name": "${name || "quality"}", "type": "manual", "rubric": "<the question>" }`));
      return 1;
    }
    signoffs[name] = recordSignoff(projectRoot, target, note);
    saveSignoffs(projectRoot, signoffs);
    const stamped = signoffs[name];
    console.log(c.green("signed off") + ` ${name} on ${stamped.date}${note ? `: ${note}` : ""}`);
    // Say what the signature is anchored to, so its expiry is not a surprise
    // later: an unanchored signature is one nothing can hold to the code.
    if (stamped.sha && stamped.paths) {
      console.log(c.gray(`   covers ${stamped.paths.join(", ")} as of ${short(stamped.sha)}`));
      console.log(c.gray("   expires when one of those paths changes"));
    } else if (!stamped.paths) {
      console.log(c.yellow("warn:") + ` "${name}" declares no "paths" — the sign-off cannot expire, ` +
        "so `verify` will report it as unverifiable rather than passing");
      console.log(c.gray(`   fix: add "paths": ["src/..."] to the check in ${CONFIG_REL}`));
    } else {
      console.log(c.yellow("warn:") + " not a git repository — nothing can tell when this signature goes stale");
    }
    return 0;
  }

  // --list prints the configured checks without running them.
  if (flagBool(flags, "list", false)) {
    console.log(c.bold("Verify checks") + c.gray(` (from ${CONFIG_REL}):`));
    console.log("");
    checks.forEach((ch, i) => {
      const what = ch.type === "manual" ? c.gray(`manual${ch.rubric ? " — " + ch.rubric : ""}`) : c.gray(ch.run);
      console.log(`  ${i + 1}. ${c.cyan((ch.name ?? "check").padEnd(16))} ${what}`);
      // A fail-closed check must be visible as one: a reader auditing the
      // gate needs to see which checks judge their own output.
      const exp = parseExpectation(ch);
      if (exp) {
        const parts = [];
        if (exp.failIfSource) parts.push(`fail if output matches /${exp.failIfSource}/`);
        if (exp.requireSource) parts.push(`require output matches /${exp.requireSource}/`);
        console.log(`     ${" ".repeat(16)} ${c.gray(parts.join("; "))}`);
      }
    });
    return 0;
  }

  const strict = flagBool(flags, "strict", false);
  const affected = flagBool(flags, "affected", false);
  // --only <cap>[,<cap>] (change 0324): the close's scope — its change's
  // capabilities and their dependents. A check that declares capabilities
  // outside it is skipped and said; one that declares none always runs.
  const only = String(flagString(flags, "only") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  // The fingerprint of the code these checks are about to run on, taken
  // BEFORE they run (change 0203): what a green run proves is the tree it
  // started from. Null outside git — then nothing is remembered or reused.
  const fingerprint = verifyFingerprint(projectRoot, read(configPath));
  if (flagBool(flags, "reuse", false) && fingerprint !== null) {
    const green = reusableGreen(projectRoot, fingerprint);
    if (green) {
      console.log(c.bold("doctrina verify") + c.gray(` — ${checks.length} check${checks.length === 1 ? "" : "s"} from ${CONFIG_REL}`));
      console.log("");
      console.log(c.green("ok") + ` reused the green run of ${green.at.replace("T", " ").slice(0, 16)} UTC — ` +
        `the code and ${CONFIG_REL} are byte-identical to what it ran on (${green.checks.join(", ")})`);
      console.log(c.gray("   `doctrina verify` runs the checks again"));
      recordRun(projectRoot, { fingerprint, ok: true, passed: green.checks.length, total: checks.length, failed: [] });
      return 0;
    }
  }
  console.log(c.bold("doctrina verify") + c.gray(` — ${checks.length} check${checks.length === 1 ? "" : "s"} from ${CONFIG_REL}`));
  const results = [];
  for (const ch of checks) {
    const name = ch.name ?? "check";
    console.log("");

    // Manual (qualitative) check: pass if signed off, else pending. Pending is
    // non-blocking by default (a report) and fails only under --strict, so CI
    // can require the human/eval sign-off without blocking local runs.
    if (ch.type === "manual") {
      console.log(c.gray(`──── ${name}: `) + c.gray(`manual${ch.rubric ? " — " + ch.rubric : ""}`));
      // Four states, one rule: only a signature that still demonstrably
      // covers the code passes. The other three warn by default and fail
      // under --strict — which is what `pending` already did, so a manual
      // check keeps ONE rule rather than gaining a second.
      const verdict = signoffState(projectRoot, ch, signoffs[name]);
      const so = verdict.record;
      const resign = c.gray(` (doctrina verify --signoff "${name}=<note>")`);
      if (verdict.state === "fresh") {
        console.log(c.green(`✓ ${name}`) + c.gray(` — signed off ${so.date}${so.note ? `: ${so.note}` : ""}`) +
          c.gray(` · still covers ${so.paths.join(", ")} at ${short(so.sha)}`));
        results.push({ name, ok: true, kind: "manual", signoff: "fresh" });
      } else if (verdict.state === "expired") {
        console.log(c.yellow(`○ ${name} — sign-off expired`) +
          c.gray(` (signed ${so.date} at ${short(so.sha)}; changed since: ${(verdict.changed ?? []).slice(0, 3).join(", ")}` +
            `${(verdict.changed ?? []).length > 3 ? `, +${(verdict.changed ?? []).length - 3} more` : ""})`) + resign);
        results.push({ name, ok: false, kind: "manual", pending: true, signoff: "expired" });
      } else if (verdict.state === "unverifiable") {
        console.log(c.yellow(`○ ${name} — sign-off cannot be verified`) +
          c.gray(` (signed ${so.date}; ${verdict.why})`) + resign);
        results.push({ name, ok: false, kind: "manual", pending: true, signoff: "unverifiable" });
      } else {
        console.log(c.yellow(`○ ${name} — pending sign-off`) + resign);
        results.push({ name, ok: false, kind: "manual", pending: true, signoff: "pending" });
      }
      continue;
    }

    if (outOfScope(ch, only)) {
      console.log(c.gray(`──── ${name}: `) + c.gray(`skip — proves ${checkCapabilities(ch).join(", ")}; this change touches ${only.join(", ")} (with what depends on it)`));
      results.push({ name, ok: true, kind: "command", skipped: true, scoped: true });
      continue;
    }

    // --affected (change 0204): a check that declares the "paths" it covers
    // runs only when the uncommitted work touches one of them. The inner
    // loop of a change — not the close, which scopes by capability. A
    // check that declares no paths covers everything and always runs; a
    // question git cannot answer runs the check.
    if (affected && declaredPaths(ch).length > 0) {
      const touched = workingChanges(projectRoot, declaredPaths(ch));
      if (touched !== null && touched.length === 0) {
        console.log(c.gray(`──── ${name}: `) + c.gray(`skip — the uncommitted work touches none of ${declaredPaths(ch).join(", ")}`));
        results.push({ name, ok: true, kind: "command", skipped: true });
        continue;
      }
    }

    // Where a check can run (change 0313, field report P19, P28): "on"
    // names the platforms it runs on, and this run says what it left out
    // instead of passing in silence; "needs" names the environment its
    // tests need, and a run without it FAILS — a suite that skips itself
    // when the service is missing exits 0 and proves nothing.
    const onList = (Array.isArray(ch.on) ? ch.on : ch.on ? [ch.on] : []).map((/** @type {string} */ x) => String(x).toLowerCase());
    if (onList.length > 0 && !onList.includes(HERE)) {
      console.log(c.gray(`○ ${name} — runs on ${onList.join(", ")}; not run on this ${HERE} machine (the CI job there runs it)`));
      results.push({ name, ok: true, kind: "command", elsewhere: onList.join(", ") });
      continue;
    }
    const unset = (Array.isArray(ch.needs) ? ch.needs : []).filter((/** @type {string} */ v) => !process.env[v]);
    if (unset.length > 0) {
      console.log(c.red(`✗ ${name}`) + c.gray(` — needs ${unset.join(", ")}, which ${unset.length === 1 ? "is" : "are"} not set: its tests would skip and prove nothing (set ${unset.length === 1 ? "it" : "them"}, or declare "on" for a platform that cannot)`));
      results.push({ name, ok: false, kind: "command" });
      continue;
    }
    const where = ch.cwd ? c.gray(` [${ch.cwd}]`) : "";
    console.log(c.gray(`──── ${name}: `) + ch.run + where);
    // Run through the shell so declared commands can use pipes, &&, env,
    // and platform builtins. stdio is inherited so the operator sees the
    // real output — verify shows the truth, it does not summarise it away.
    // An optional per-check `cwd` (relative to the project root) lets a
    // monorepo target a sub-package, e.g. { run: "node --test", cwd:
    // "packages/api" } — the multi-service shape the contract artifact
    // also serves.
    // A check that declares OUTPUT EXPECTATIONS must have its output READ,
    // which is not the same as withholding it. The first cut ran such a
    // check piped and echoed the whole buffer at the end — forty seconds of
    // blank terminal on this project's own suite, and worse on anything
    // slower. Reading and showing are independent: the tee streams every
    // chunk as it arrives AND accumulates it for the match.
    const expectation = parseExpectation(ch);
    // Under --json the child is TEED as well (change 0114): with
    // `stdio: "inherit"` its bytes go straight to the file descriptors,
    // past the envelope's capture, so a failing check's diagnostics landed
    // on the real stderr while the JSON said `"stderr": []`.
    const testShaped = !expectation && (TEST_NAME.test(String(ch.name ?? "")) || TEST_RUN.test(String(ch.run ?? "")));
    const checkEnv = withConsoleCli(process.env, { execPath: process.execPath, cli: SELF });
    // A timeout runs the check through the tee too: killing the whole tree
    // needs the child handle (change 0348).
    const res = expectation || testShaped || wantsJson(flags) || ch.timeout !== undefined
      ? await runTee(ch.run, ch.cwd ? path.resolve(projectRoot, ch.cwd) : projectRoot, checkEnv, ch.timeout !== undefined ? ch.timeout * 1000 : undefined)
      : spawnSync(ch.run, {
        cwd: ch.cwd ? path.resolve(projectRoot, ch.cwd) : projectRoot,
        shell: true,
        stdio: "inherit",
        env: checkEnv,
      });

    const hung = Boolean(/** @type {any} */ (res).timedOut);
    let ok = !hung && !res.error && res.status === 0;
    /** @type {string | null} */
    let expectationNote = null;
    if (ok && expectation) {
      // THE FAIL-CLOSED RULE. A green exit code answers "did the runner
      // crash", never "did the runner do anything". A suite whose filter
      // matched nothing prints "0 scenarios" and exits 0, and every gate
      // above this one calls that a pass. An expectation makes the run's
      // own output part of the verdict.
      // The tee already interleaves both streams in the order they arrived,
      // which is the order a human read them in.
      const output = res.output ?? `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
      const verdict = judgeOutput(expectation, output);
      if (!verdict.ok) {
        ok = false;
        expectationNote = verdict.reason ?? null;
      }
    }

    if (ok && testShaped && EMPTY_TEST_RUN.test(res.output ?? "")) {
      ok = false;
      expectationNote = "it ran no test — add a test file, or declare what an honest run prints: \"expect\": {\"require_output_matches\": \"<regex>\"}";
    }

    if (hung) {
      console.log(c.red(`✗ ${name}`) + c.gray(` — HANG: still running after ${ch.timeout}s; its process tree was killed. A test that leaves a server, socket or timer open keeps the runner alive — close it in the test, or raise "timeout" in ${CONFIG_REL} if the check is only slow`));
    } else if (res.error) {
      console.log(c.red(`✗ ${name}`) + c.gray(` — could not run: ${res.error.message}`));
    } else if (expectationNote) {
      console.log(c.red(`✗ ${name}`) + c.gray(` — exit 0, but ${expectationNote}`));
    } else {
      console.log(ok ? c.green(`✓ ${name}`) : c.red(`✗ ${name} (exit ${res.status})`));
    }
    results.push({ name, ok, kind: "command", ...(hung ? { hang: true } : {}) });
    // Fail fast is tempting, but running every check surfaces all breakage
    // in one pass — more useful for an agent fixing the gap.
  }

  const cmdFailed = results.filter((r) => r.kind === "command" && !r.ok);
  const pending = results.filter((r) => r.pending);
  const passed = results.filter((r) => r.ok).length;
  console.log("");
  // The gate fails on any failed command check, or (only under --strict) any
  // manual check still awaiting sign-off. Pending manual checks are otherwise
  // a non-blocking report.
  const failGate = cmdFailed.length > 0 || (strict && pending.length > 0);
  const skipped = results.filter((r) => r.skipped);
  const scopedOut = skipped.filter((r) => r.scoped);
  const affectedOut = skipped.filter((r) => !r.scoped);
  const away = results.filter((r) => r.elsewhere);
  const pendNote = (pending.length > 0 ? c.gray(` (${pending.length} manual pending)`) : "") +
    (away.length > 0 ? c.gray(` (${away.length} not run here: ${away.map((r) => `${r.name} on ${r.elsewhere}`).join(", ")})`) : "") +
    (scopedOut.length > 0 ? c.gray(` (${scopedOut.length} not this change's: ${scopedOut.map((r) => r.name).join(", ")})`) : "") +
    (affectedOut.length > 0 ? c.gray(` (${affectedOut.length} skipped by --affected: ${affectedOut.map((r) => r.name).join(", ")})`) : "");
  if (!failGate) {
    const ran = passed - skipped.length - away.length;
    console.log(c.green("ok") + ` ${ran}/${results.length - skipped.length - away.length} checks passed${pendNote}`);
    // Remembered only when EVERY check passed — a run green with a manual
    // check still pending is a report, not something a close may stand on,
    // and neither is a run --affected cut short.
    if (fingerprint !== null && pending.length === 0 && skipped.length === 0) {
      recordGreen(projectRoot, fingerprint, results.map((r) => r.name));
    }
    // What the console's gate shows: a whole run, not one --affected cut short.
    if (skipped.length === 0) recordRun(projectRoot, { fingerprint, ok: true, passed: ran, total: results.length, failed: [] });
    return 0;
  }
  // A failure is shown whatever cut the run short (change 0269).
  recordRun(projectRoot, { fingerprint, ok: false, passed, total: results.length, failed: cmdFailed.map((r) => r.name) });
  const reasons = [];
  const hungChecks = cmdFailed.filter((r) => /** @type {any} */ (r).hang);
  const plainFailed = cmdFailed.filter((r) => !(/** @type {any} */ (r).hang));
  if (plainFailed.length > 0) reasons.push(`failed: ${plainFailed.map((r) => r.name).join(", ")}`);
  if (hungChecks.length > 0) reasons.push(`hung: ${hungChecks.map((r) => r.name).join(", ")}`);
  if (strict && pending.length > 0) reasons.push(`pending sign-off: ${pending.map((r) => r.name).join(", ")}`);
  console.log(c.red("fail") + ` ${passed}/${results.length} checks passed — ${reasons.join("; ")}`);
  return 1;
}

// Run a command, streaming its output to the terminal AS IT ARRIVES while
// accumulating a copy for an expectation to match against.
//
// `spawnSync` cannot do this: it either inherits the streams (visible,
// unreadable) or pipes them (readable, invisible until it exits). The async
// spawn gives both, at the cost of this function existing.
//
// Both streams accumulate into ONE buffer in arrival order, so a pattern
// spanning them matches the same text the operator saw, and stderr is
// echoed to stderr so redirection still behaves.
//
// `timeoutMs` (change 0348) kills the whole process tree once the check
// outlives it and reports `timedOut`: a hung runner is a HANG, not a pass
// that never came back. The tree, not the shell: `taskkill /T` on Windows,
// elsewhere the process group the child leads.
//
// @returns {Promise<{status: number|null, output: string, error?: Error, timedOut?: boolean}>}
/** @param {number} [timeoutMs] */
function runTee(command, cwd, env = process.env, timeoutMs) {
  return new Promise((resolve) => {
    let child;
    const win = process.platform === "win32";
    try {
      child = spawn(command, { cwd, shell: true, stdio: ["inherit", "pipe", "pipe"], env, detached: !win && timeoutMs !== undefined });
    } catch (err) {
      resolve({ status: null, output: "", error: /** @type {Error} */ (err) });
      return;
    }
    let timedOut = false;
    const timer = timeoutMs === undefined ? null : setTimeout(() => {
      timedOut = true;
      try {
        if (win) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
        else process.kill(-/** @type {number} */ (child.pid), "SIGKILL");
      } catch {
        try { child.kill("SIGKILL"); } catch { /* already gone */ }
      }
    }, timeoutMs);

    let output = "";
    const tee = (stream, sink) => {
      if (!stream) return;
      stream.setEncoding("utf8");
      stream.on("data", (chunk) => {
        output += chunk;
        sink.write(chunk);
      });
    };
    tee(child.stdout, process.stdout);
    tee(child.stderr, process.stderr);

    child.on("error", (err) => { if (timer) clearTimeout(timer); resolve({ status: null, output, error: err }); });
    // "close" rather than "exit": it fires once the streams are drained, so
    // no trailing output is dropped from the match or the terminal.
    child.on("close", (status) => { if (timer) clearTimeout(timer); resolve({ status, output, ...(timedOut ? { timedOut } : {}) }); });
  });
}

// An `expect` block, normalised and compiled, or null when the check does
// not declare one. Runner-agnostic by construction: Doctrina supplies no
// patterns of its own and knows nothing about what the output means — the
// project declares the line that proves its run was real.
//
//   "expect": {
//     "fail_if_output_matches": "0 scenarios|0 features",
//     "require_output_matches": "\\d+ scenarios? passed"
//   }
export function parseExpectation(check) {
  const raw = check?.expect;
  if (!raw || typeof raw !== "object") return null;
  const out = {};
  if (typeof raw.fail_if_output_matches === "string" && raw.fail_if_output_matches !== "") {
    out.failIf = new RegExp(raw.fail_if_output_matches, "im");
    out.failIfSource = raw.fail_if_output_matches;
  }
  if (typeof raw.require_output_matches === "string" && raw.require_output_matches !== "") {
    out.requireMatch = new RegExp(raw.require_output_matches, "im");
    out.requireSource = raw.require_output_matches;
  }
  return out.failIf || out.requireMatch ? out : null;
}

/** @returns {{ok: boolean, reason?: string}} */
export function judgeOutput(expectation, output) {
  if (expectation.failIf && expectation.failIf.test(output)) {
    return {
      ok: false,
      reason: `its output matched /${expectation.failIfSource}/ — the check declares that shape a failure (a run that executed nothing exits 0 too)`,
    };
  }
  if (expectation.requireMatch && !expectation.requireMatch.test(output)) {
    return {
      ok: false,
      reason: `its output never matched /${expectation.requireSource}/ — the check requires that proof of a real run`,
    };
  }
  return { ok: true };
}


// The reproducibility lint, rendered. The lint itself is a collection in
// lib/reproducibility.js so `doctor` can ask for it in process.
function renderReproducibility(projectRoot) {
  const { packages, findings } = collectReproducibility(projectRoot);
  console.log(c.bold("doctrina verify --clean") + c.gray(" — reproducibility lint (static, not a real fresh install)"));
  console.log("");
  if (packages === 0) {
    console.log(c.gray("no package.json found — nothing this lint can check (it knows Node/npm footguns)"));
    return 0;
  }
  if (findings.length === 0) {
    console.log(c.green("ok") + ` ${packages} package.json file${packages === 1 ? "" : "s"} — no reproducibility risks found`);
    return 0;
  }
  for (const f of findings) console.log(`  ${c.yellow("!")} ${f}`);
  console.log("");
  console.log(c.red("fail") + ` ${findings.length} reproducibility risk${findings.length === 1 ? "" : "s"} — a clean checkout may not build`);
  return 1;
}

export const help = `
Usage: doctrina verify [--list] [--init] [--clean] [--strict] [--reuse] [--affected] [--only <cap>[,<cap>]] [--signoff "<name>=<note>"] [--force]

Run the project-declared build/verify checks from ${CONFIG_REL} in order,
streaming their output, and exit non-zero if any check fails. This is the
real "does the code work" gate, separate from the structural \`validate\`.

${CONFIG_REL} shape (an optional per-check "cwd", relative to the project
root, targets a sub-package in a monorepo; a "manual" check is the
qualitative gate — judged by a human/eval, recorded as a sign-off, not run):
  {
    "checks": [
      { "name": "typecheck", "run": "tsc --noEmit", "cwd": "packages/api",
        "paths": ["packages/api"] },
      { "name": "test",      "run": "npm test" },
      { "name": "build",     "run": "npm run build" },
      { "name": "chronicle", "type": "manual", "rubric": "is the chronicle enjoyable to read?" }
    ]
  }

"paths" (git pathspecs, relative to the project root) says what a check
covers: --affected runs it only when the uncommitted work touches one, and a
manual check's sign-off expires when one changes.

WHAT A CHECK PROVES. "capabilities": ["db", "api"] names the capabilities
whose behaviour the check proves. \`close\` runs it only when its change
touches one of them, or a capability whose Depends on names one; a check
with no "capabilities" runs for every change. A plain \`doctrina verify\`
runs every check. A name with no spec is refused.

WHERE A CHECK RUNS. "on": "windows" (or ["windows", "linux"]; macos too)
runs the check only there — elsewhere it is listed as not run here, never
passed in silence. "needs": ["AEGIS_POSTGRES_URL"] names the environment its
tests need: a run without it FAILS, because a suite that skips itself when
the service is missing exits 0 and proves nothing. Cite a criterion's proof
the same way — "verified by \`tests/windows_fw.rs\` (on windows)" or
"(needs AEGIS_POSTGRES_URL)" — and coverage says it was not run here.

A manual check passes when it has been signed off and is otherwise reported
as "pending" — non-blocking by default, failing only under --strict (so CI
can require the sign-off). Sign-offs are stored in ${SIGNOFF_REL}.

OUTPUT EXPECTATIONS — fail-closed on a run that did nothing. An exit code
answers "did the runner crash", never "did the runner run anything": a suite
whose filter matched no cases prints "0 scenarios" and exits 0, and every
gate calls it a pass. Add an "expect" block to make the output part of the
verdict:

      { "name": "e2e", "run": "behave --tags @smoke",
        "expect": { "fail_if_output_matches": "0 scenarios",
                    "require_output_matches": "\\\\d+ scenarios? passed" } }

Doctrina supplies no patterns of its own and knows nothing about what the
output means — the project declares the line that proves its run was real,
so this works for any runner in any language. An expect-carrying check
still streams: its output is teed to the terminal as it arrives while a
copy accumulates for the match. An "expect" pattern that is not a valid
regular expression fails at config time, not silently.

TIMEOUTS — a check may declare "timeout": <seconds>. A check still running
then is killed with its whole process tree and reported as HANG, which
fails the gate like a failure does: a runner waiting on a port, an open
handle or a prompt never holds the gate open. \`verify --init\` writes
"timeout": 300 on every check it seeds.

      { "name": "e2e", "run": "npm run e2e", "timeout": 600 }

Flags:
  --init     Scaffold a starter ${CONFIG_REL} (refuses to overwrite without --force):
             the build and test commands the code inventory finds in the
             project's manifests, or a fail-closed example when it finds none
  --list     Print the configured checks without running them
  --clean    Don't run checks; lint the project's package.json files for
             reproducibility footguns (entry points in a build dir with no
             prepare/prepack; a Prisma dep with no generate on install) so
             "verify green" can't hide a clean checkout that won't build.
  --strict   Fail the gate when a manual check is still pending sign-off
  --reuse    Skip the checks when the last fully green run covered this exact
             code: the working tree (tracked, untracked, edits) minus
             .doctrina/, plus ${CONFIG_REL}, are byte-identical. \`close\` runs
             verify this way; a plain \`doctrina verify\` always runs them.
  --affected Run a check that declares "paths" only when the uncommitted work
             (edits against HEAD, untracked files) touches one of them —
             the inner loop of a change. Checks with no "paths" always run;
             \`close\` never passes it. Never remembered by --reuse.
  --only <cap>[,<cap>]
             Skip a check whose "capabilities" are none of these (what
             \`close\` passes: its change's capabilities and their
             dependents). Checks with no "capabilities" always run. Never
             remembered by --reuse.
  --signoff "<name>=<note>"
             Record today's sign-off for a manual check, then exit
  --force    With --init, overwrite an existing config
`;
