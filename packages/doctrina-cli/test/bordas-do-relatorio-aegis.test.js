// @ts-check
// Change 0315: the edges of the AEGIS field report — P3 (a lane record read
// as noise), P4 (What, Scope and tasks written by hand), P12 (init sent an
// empty repository with a package.json to absorb its code), P20 ("could
// not" flagged as a hedge), P23 (the skill template linked a page projects
// do not have), P24 (shared wiring counted against eleven capabilities), P27
// (braces in ADR evidence), P31 (a capability's name held every later change
// as a duplicate), P33 (a clock behind dated an ADR wrong, in silence), P34
// (.env.example only at the root; no way to say a contract has no runtime
// surface), P37 (no Wiring origin for a value a step derives).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { expandBraces } from "../src/lib/validation-model.js";
import { checkStructure } from "../src/lib/runtime.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function sandbox(extraEnv = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0315-"));
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home"), ...extraEnv };
  const run = (/** @type {string[]} */ args, cwd = dir) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  return { dir, run };
}

test("P4: change fill writes What, Scope and tasks; P3: an unsure lane records only its signals", () => {
  const { dir, run } = sandbox();
  try {
    run(["init", "--non-interactive", "--project-name", "aegis"]);
    run(["work", "tidy the readme", "--chore", "--id", "0001-t", "--quiet"]);
    const f = run(["change", "fill", "0001-t", "--what", "README tidied.", "--scope", "nothing else.", "--task", "tidy", "--task", "links", "--task", "spelling", "--task", "a fourth"]);
    assert.equal(f.status, 0, f.stdout + f.stderr);
    const proposal = readFileSync(path.join(dir, ".doctrina", "changes", "0001-t", "proposal.md"), "utf8");
    assert.match(proposal, /## What\n\n- README tidied\.\n/);
    assert.match(proposal, /## Scope boundaries\n\n- nothing else\.\n/);
    assert.doesNotMatch(proposal, /The shape of the change/);
    const tasks = readFileSync(path.join(dir, ".doctrina", "changes", "0001-t", "tasks.md"), "utf8");
    assert.deepEqual(tasks.match(/^- \[ \] .+$/gm), ["- [ ] tidy", "- [ ] links", "- [ ] spelling", "- [ ] a fourth"]);
    assert.doesNotMatch(tasks, /^- \[ \]\s*$/m, "no empty box left");
    // Change 0318: fewer tasks than the scaffold's boxes leave none empty.
    run(["work", "tidy the changelog", "--chore", "--id", "0003-c", "--quiet"]);
    assert.equal(run(["change", "fill", "0003-c", "--task", "only one"]).status, 0);
    const few = readFileSync(path.join(dir, ".doctrina", "changes", "0003-c", "tasks.md"), "utf8");
    assert.deepEqual(few.match(/^- \[ \].*$/gm), ["- [ ] only one"]);
    assert.equal(run(["change", "tick", "0003-c", "--all"]).status, 0, "tick finds no placeholder");
    // Change 0337: the card's lines follow a bar; a bar with no "Name:" is text.
    run(["work", "the export", "--chore", "--id", "0004-e", "--quiet"]);
    run(["change", "fill", "0004-e", "--task", "write the endpoint | Files: src/x.js | Verify: npm test", "--task", "a or b | not a field"]);
    run(["change", "fill", "0004-e", "--task", "third | Verify: npm run e2e"]);
    const card = readFileSync(path.join(dir, ".doctrina", "changes", "0004-e", "tasks.md"), "utf8");
    assert.match(card, /^- \[ \] write the endpoint\n {2}Files: src\/x\.js\n {2}Verify: npm test\n- \[ \] a or b \| not a field\n- \[ \] third\n {2}Verify: npm run e2e$/m);
    assert.match(run(["change", "card", "0004-e"]).stdout, /it runs the card's check \(`npm test`\) and ticks only when it passes/);

    run(["work", "add a widget to the page", "--id", "0002-w", "--quiet"]);
    const lane = readFileSync(path.join(dir, ".doctrina", "changes", "0002-w", "proposal.md"), "utf8").match(/^- \*\*Lane:\*\* (.*)$/m)?.[1] ?? "";
    assert.doesNotMatch(lane, /uncertain|nothing to act on/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P12: a repository with only a package.json is not told to absorb code", () => {
  const { dir, run } = sandbox();
  try {
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "aegis" }));
    const r = run(["init", "--non-interactive", "--project-name", "aegis"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    // It leads with the description, as for an empty repository; the
    // absorb is offered only as the alternative.
    assert.match(r.stdout, /Next: give your AI agent the whole project description/);
    assert.doesNotMatch(r.stdout, /Next: this repository already has code/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P20: clarify reads 'could not' as a fact; P23: the skill template links no missing page", () => {
  const { dir, run } = sandbox();
  try {
    run(["init", "--non-interactive", "--project-name", "aegis"]);
    run(["spec", "new", "audit"]);
    const spec = path.join(dir, ".doctrina", "specs", "audit", "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8").replace(/### Ubiquitous\n\n-\n/, "### Ubiquitous\n\n- The system shall list the settings that could not be read.\n"));
    const clar = run(["clarify", ".doctrina/specs/audit/spec.md"]);
    assert.doesNotMatch(clar.stdout, /weasel "could"/);
    run(["skill", "new", "aegis-ci"]);
    assert.doesNotMatch(readFileSync(path.join(dir, ".doctrina", "skills", "aegis-ci.md"), "utf8"), /docs\/en\/workflow\.md/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P27: braces in ADR evidence expand; P33: DOCTRINA_TODAY dates what the CLI writes, and an ADR dated behind its predecessor warns", () => {
  assert.deepEqual(expandBraces("crates/a/src/{db,server}.rs"), ["crates/a/src/db.rs", "crates/a/src/server.rs"]);
  assert.deepEqual(expandBraces("src/x.rs"), ["src/x.rs"]);
  const { dir, run } = sandbox({ DOCTRINA_TODAY: "2026-12-04" });
  try {
    run(["init", "--non-interactive", "--project-name", "aegis"]);
    mkdirSync(path.join(dir, "src"));
    writeFileSync(path.join(dir, "src", "db.rs"), "//\n");
    writeFileSync(path.join(dir, "src", "server.rs"), "//\n");
    run(["decision", "new", "Controller ports"]);
    const decisions = path.join(dir, ".doctrina", "decisions");
    const first = path.join(decisions, readdirSync(decisions).find((f) => f.startsWith("0001")) ?? "");
    assert.match(readFileSync(first, "utf8"), /- \*\*Date:\*\* 2026-12-04/);
    writeFileSync(first, readFileSync(first, "utf8").replace(/- \*\*Evidence:\*\*.*$/m, "- **Evidence:** `src/{db,server}.rs`"));
    const second = sandboxRun(run, ["decision", "new", "Retention"], { DOCTRINA_TODAY: "2026-12-02" }, dir);
    assert.equal(second.status, 0, second.stdout + second.stderr);
    const v = run(["validate"]);
    assert.doesNotMatch(v.stdout + v.stderr, /src\/\{db,server\}\.rs` which is missing/);
    assert.match(v.stdout + v.stderr, /0002-retention\.md: dated 2026-12-02, before ADR 0001 \(2026-12-04\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function sandboxRun(/** @type {any} */ _run, /** @type {string[]} */ args, /** @type {Record<string, string>} */ extra, /** @type {string} */ cwd) {
  return spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(cwd, ".home"), ...extra } });
}

test("P34: an .env.example below the root counts, and a contract may say it has no runtime surface", () => {
  const { dir, run } = sandbox();
  try {
    run(["init", "--non-interactive", "--project-name", "aegis"]);
    mkdirSync(path.join(dir, "deploy", "central"), { recursive: true });
    writeFileSync(path.join(dir, "deploy", "central", ".env.example"), "AEGIS_CENTRAL_PORT=7443\n");
    spawnSync("git", ["add", "-A"], { cwd: dir });
    const contract = "# Contract — central\n\n- **Runtime surface:** n/a — a gRPC protocol between two binaries\n\n## Environment\n\n| Variable | Purpose |\n|---|---|\n| AEGIS_CENTRAL_PORT | the port |\n";
    assert.deepEqual(checkStructure(dir, contract).filter((f) => f.code === "CT02"), [], "found in deploy/central/.env.example");
    run(["contract", "new", "central"]);
    writeFileSync(path.join(dir, ".doctrina", "contracts", "central.md"), contract);
    run(["index", "rebuild"]);
    const check = run(["contract", "check"]);
    assert.match(check.stdout, /runtime surface: n\/a — a gRPC protocol between two binaries/);
    assert.doesNotMatch(check.stdout, /runtime surface is unchecked/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P24: a shared wiring file is said once and counted against no capability", () => {
  const { dir, run } = sandbox();
  try {
    const git = (/** @type {string[]} */ args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    git(["config", "user.email", "t@example.com"]);
    git(["config", "user.name", "t"]);
    run(["init", "--non-interactive", "--project-name", "aegis"]);
    mkdirSync(path.join(dir, "src"));
    writeFileSync(path.join(dir, "src", "lib.rs"), "// wiring\n");
    for (const cap of ["alerts", "events", "reports"]) {
      run(["spec", "new", cap]);
      const spec = path.join(dir, ".doctrina", "specs", cap, "spec.md");
      writeFileSync(spec, readFileSync(spec, "utf8").replace("**Implementation:** planned", "**Implementation:** planned — later\n**Source:** `src/**`"));
    }
    run(["index", "rebuild"]);
    git(["add", "-A"]);
    git(["commit", "-qm", "baseline"]);
    run(["work", "alerts page", "--id", "0001-alerts", "--capability", "alerts", "--quiet"]);
    writeFileSync(path.join(dir, "src", "lib.rs"), "// wiring, plus the alerts route\n");
    const r = run(["review", "--change", "0001-alerts"]);
    assert.match(r.stdout + r.stderr, /a shared file changed \(src\/lib\.rs\) — claimed by 3\+ capabilities each, so counted against none/);
    assert.doesNotMatch(r.stdout + r.stderr, /carries no delta for/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
