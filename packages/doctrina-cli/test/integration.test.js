import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync, mkdirSync, statSync, readdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { parseLedger } from "../src/lib/ledger.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");

function runCli(args, { cwd } = {}) {
  return spawnSync("node", [cliEntry, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
}

function makeTempProject() {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "doctrina-test-"));
  return tmp;
}

// Fill the scaffold's placeholder tasks with real text, then check every
// GitHub-style checkbox in a change's tasks.md and proposal.md so it clears
// the archive verification gate (3.3). Mirrors a real operator planning,
// finishing, and verifying the work before archiving — an empty "- [ ]"
// left from the scaffold now FAILS analyze and cannot be ticked, so the
// helper writes a real task line first.
// Plan a scaffolded change the way an agent is required to: real tasks in
// place of the placeholder boxes, and a proposal that actually says why the
// change exists and what it does. Both are gates (`analyze` refuses either
// left as scaffold), so a fixture that skips them is not testing the flow
// the framework prescribes — it is testing a state the framework rejects.
function planTasks(tmp, id) {
  const dir = path.join(tmp, ".doctrina", "changes", id);
  const tasks = path.join(dir, "tasks.md");
  if (existsSync(tasks)) {
    writeFileSync(tasks, readFileSync(tasks, "utf8").replace(/^(\s*-\s*\[[ xX]\])\s*$/gm, "$1 implement the change"));
  }
  const proposal = path.join(dir, "proposal.md");
  if (existsSync(proposal)) {
    let text = readFileSync(proposal, "utf8");
    const nl = text.includes("\r\n") ? "\r\n" : "\n";
    for (const [heading, prose] of [["Why", "Because the fixture needs a reason."],
                                    ["What", "The shape of the change under test."]]) {
      const at = text.search(new RegExp(`^##[ \\t]+${heading}[ \\t]*\\r?$`, "m"));
      if (at < 0) continue;
      const headEnd = text.indexOf("\n", at) + 1;
      const rest = text.slice(headEnd);
      const nextAt = rest.search(/^##[ \t]/m);
      const body = nextAt < 0 ? rest : rest.slice(0, nextAt);
      if (body.replace(/<!--[\s\S]*?-->/g, "").trim() !== "") continue;
      text = text.slice(0, headEnd) + nl + prose + nl + nl + (nextAt < 0 ? "" : rest.slice(nextAt));
    }
    writeFileSync(proposal, text);
  }
}

function completeChange(tmp, id) {
  planTasks(tmp, id);
  for (const f of ["tasks.md", "proposal.md"]) {
    const p = path.join(tmp, ".doctrina", "changes", id, f);
    if (existsSync(p)) writeFileSync(p, readFileSync(p, "utf8").replaceAll("- [ ]", "- [x]"));
  }
}


// An ADR must say something before it can be accepted (change 0065): the
// framework refuses to turn an untouched template into an immutable standing
// rule. Tests that only need an ACCEPTED ADR write a one-line body first,
// exactly as a person would.
function writeAdrBody(tmp, num = "0001") {
  const dir = path.join(tmp, ".doctrina", "decisions");
  const file = readdirSync(dir).find((f) => f.startsWith(`${num}-`));
  if (!file) return;
  const p = path.join(dir, file);
  let text = readFileSync(p, "utf8");
  for (const [name, body] of [
    ["Context", "The forces that made this decision necessary."],
    ["Decision", "The decision, stated in one line."],
    ["Consequences", "What this costs and what it buys."],
  ]) {
    text = text.replace(new RegExp(`(## ${name}\\r?\\n\\r?\\n)`), `$1${body}\n\n`);
  }
  writeFileSync(p, text);
}

test("init with --non-interactive creates AGENTS.md and .doctrina/", () => {
  const tmp = makeTempProject();
  try {
    const r = runCli(
      ["init", "--non-interactive", "--project-name", "Acme", "--project-description", "Test project"],
      { cwd: tmp },
    );
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.ok(existsSync(path.join(tmp, "AGENTS.md")));
    assert.ok(existsSync(path.join(tmp, ".doctrina", "product.md")));
    assert.ok(existsSync(path.join(tmp, ".doctrina", "index.json")));
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.equal(index.project, "Acme");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init refuses to overwrite without --force", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "A"], { cwd: tmp });
    const second = runCli(["init", "--non-interactive", "--project-name", "B"], { cwd: tmp });
    assert.equal(second.status, 1);
    assert.match(second.stderr, /already exists/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init --agent all installs every supported adapter file", () => {
  const tmp = makeTempProject();
  try {
    const r = runCli(
      ["init", "--non-interactive", "--project-name", "Acme", "--agent", "all"],
      { cwd: tmp },
    );
    assert.equal(r.status, 0, r.stderr || r.stdout);
    // Codex has no file (reads AGENTS.md natively); the other seven do.
    const expectedFiles = [
      "CLAUDE.md",
      ".cursor/rules/00-doctrina.mdc",
      ".github/copilot-instructions.md",
      "GEMINI.md",
      "CONVENTIONS.md",
      ".windsurfrules",
      ".continue/rules/00-doctrina.md",
    ];
    for (const f of expectedFiles) {
      assert.ok(existsSync(path.join(tmp, f)), `expected ${f} to exist`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init --agent claude installs CLAUDE.md adapter", () => {
  const tmp = makeTempProject();
  try {
    const r = runCli(
      ["init", "--non-interactive", "--project-name", "Acme", "--agent", "claude"],
      { cwd: tmp },
    );
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.ok(existsSync(path.join(tmp, "CLAUDE.md")));
    const content = readFileSync(path.join(tmp, "CLAUDE.md"), "utf8");
    assert.match(content, /@AGENTS\.md/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init --agent claude installs native slash commands for the core loop", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme", "--agent", "claude"], { cwd: tmp });
    const cmds = ["work", "next", "context", "status", "why"];
    for (const cmd of cmds) {
      const p = path.join(tmp, ".claude", "commands", `doctrina-${cmd}.md`);
      assert.ok(existsSync(p), `expected slash command doctrina-${cmd}.md`);
    }
    // The PROJECT_NAME token is substituted and no raw template token leaks.
    const work = readFileSync(path.join(tmp, ".claude", "commands", "doctrina-work.md"), "utf8");
    assert.match(work, /\*\*Acme\*\*/);
    assert.doesNotMatch(work, /\{\{/);
    assert.match(work, /doctrina work "\$ARGUMENTS"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init --agent cursor installs the rule and the core loop as skills", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme", "--agent", "cursor"], { cwd: tmp });
    assert.ok(existsSync(path.join(tmp, ".cursor", "rules", "00-doctrina.mdc")), "the rule file");
    // Skills since change 0238: Cursor documents skills, not .cursor/commands/.
    for (const cmd of ["work", "next", "context", "status", "why"]) {
      const p = path.join(tmp, ".cursor", "skills", `doctrina-${cmd}`, "SKILL.md");
      assert.ok(existsSync(p), `expected skill doctrina-${cmd}`);
    }
    const work = readFileSync(path.join(tmp, ".cursor", "skills", "doctrina-work", "SKILL.md"), "utf8");
    assert.match(work, /Acme/);
    assert.doesNotMatch(work, /\{\{/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("spec new adds entry to index.json", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["spec", "new", "billing"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const spec = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    assert.match(spec, /Capability:\*\*\s+billing/);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.ok(index.artifacts.specs.find((s) => s.id === "billing"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change new + apply + archive round-trip", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const open = runCli(["change", "new", "0001", "first change"], { cwd: tmp });
    assert.equal(open.status, 0, open.stderr || open.stdout);
    assert.ok(existsSync(path.join(tmp, ".doctrina", "changes", "0001", "proposal.md")));

    // Hand-author an ADDED delta for a new capability
    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001", "specs", "core", "delta.md");
    mkdirSync(path.dirname(deltaPath), { recursive: true });
    writeFileSync(
      deltaPath,
      "# Spec Delta — capability: core\n\n**Operation:** ADDED\n**Target spec on apply:** `.doctrina/specs/core/spec.md`\n\n---\n\n# Spec — Core\n\nbody\n",
    );

    planTasks(tmp, "0001");

    const apply = runCli(["change", "apply", "0001"], { cwd: tmp });
    assert.equal(apply.status, 0, apply.stderr || apply.stdout);
    assert.ok(existsSync(path.join(tmp, ".doctrina", "specs", "core", "spec.md")));
    const proposalAfterApply = readFileSync(path.join(tmp, ".doctrina", "changes", "0001", "proposal.md"), "utf8");
    assert.match(proposalAfterApply, /\*\*Status:\*\*\s+applied/);
    assert.match(proposalAfterApply, /\*\*Applied:\*\*\s+\d{4}-\d{2}-\d{2}/);

    completeChange(tmp, "0001"); // finish + verify before archiving (3.3 gate)
    const archive = runCli(["change", "archive", "0001"], { cwd: tmp });
    assert.equal(archive.status, 0, archive.stderr || archive.stdout);
    assert.ok(!existsSync(path.join(tmp, ".doctrina", "changes", "0001")));

    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.equal(index.artifacts.changes.length, 0);
    assert.equal(index.artifacts.changes_archive.length, 1);
    assert.ok(index.artifacts.specs.find((s) => s.id === "core"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change archive refuses while tasks or verification are unchecked", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-undone", "do a thing"], { cwd: tmp });
    planTasks(tmp, "0001-undone");
    runCli(["change", "apply", "0001-undone"], { cwd: tmp }); // zero deltas -> applied
    // Archive WITHOUT finishing tasks or verification: the gate must refuse.
    const r = runCli(["change", "archive", "0001-undone"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /refusing to archive[\s\S]*\[verification\]/);
    assert.match(r.stderr, /unchecked task/);
    assert.match(r.stderr, /unmet verification item/);
    assert.match(r.stderr, /--force/);
    // The change folder is untouched — nothing was moved, the index is clean.
    assert.ok(existsSync(path.join(tmp, ".doctrina", "changes", "0001-undone")));
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.equal(index.artifacts.changes_archive.length, 0);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change archive --force archives an unverified change and warns", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-rush", "rush it"], { cwd: tmp });
    planTasks(tmp, "0001-rush");
    runCli(["change", "apply", "0001-rush"], { cwd: tmp });
    const r = runCli(["change", "archive", "0001-rush", "--force"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /change archive[\s\S]*\(--force\)/);
    assert.ok(!existsSync(path.join(tmp, ".doctrina", "changes", "0001-rush")));
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.equal(index.artifacts.changes_archive.length, 1);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change apply with zero deltas still flips proposal to applied", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const open = runCli(["change", "new", "0001-metadata", "metadata only"], { cwd: tmp });
    assert.equal(open.status, 0, open.stderr || open.stdout);
    planTasks(tmp, "0001-metadata");
    const apply = runCli(["change", "apply", "0001-metadata"], { cwd: tmp });
    assert.equal(apply.status, 0, apply.stderr || apply.stdout);
    assert.match(apply.stdout, /no spec deltas/);
    const proposal = readFileSync(
      path.join(tmp, ".doctrina", "changes", "0001-metadata", "proposal.md"),
      "utf8",
    );
    assert.match(proposal, /\*\*Status:\*\*\s+applied/);
    assert.match(proposal, /\*\*Applied:\*\*\s+\d{4}-\d{2}-\d{2}/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change apply keeps the index in sync with the tree (no apply→archive drift)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-x", "do x"], { cwd: tmp });
    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001-x", "specs", "core", "delta.md");
    mkdirSync(path.dirname(deltaPath), { recursive: true });
    writeFileSync(
      deltaPath,
      "# Spec Delta — capability: core\n\n**Operation:** ADDED\n**Target spec on apply:** `.doctrina/specs/core/spec.md`\n\n---\n\n# Spec — Core\n\nbody\n",
    );
    planTasks(tmp, "0001-x");
    runCli(["change", "apply", "0001-x"], { cwd: tmp });
    // The change entry's status must follow the proposal (applied), or the
    // index drifts from the tree until archive.
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.equal(index.artifacts.changes.find((ch) => ch.id === "0001-x").status, "applied");
    const check = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(check.status, 0, check.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change apply with zero deltas also keeps the index in sync", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-meta", "metadata only"], { cwd: tmp });
    planTasks(tmp, "0001-meta");
    runCli(["change", "apply", "0001-meta"], { cwd: tmp });
    const check = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(check.status, 0, check.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("hooks install writes an executable pre-commit hook", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // bootstrap a fake git dir
    // A real repository: the hooks directory is asked of git (change 0250) —
    // a folder named `.git` is not one, and in a worktree `.git` is a file.
    spawnSync("git", ["init", "-q"], { cwd: tmp });
    const r = runCli(["hooks", "install"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const hookPath = path.join(tmp, ".git", "hooks", "pre-commit");
    assert.ok(existsSync(hookPath));
    if (process.platform !== "win32") {
      const mode = statSync(hookPath).mode & 0o777;
      assert.ok(mode & 0o100, `expected executable bit, got ${mode.toString(8)}`);
    }
    const body = readFileSync(hookPath, "utf8");
    assert.match(body, /doctrina validate/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("hooks install fails outside a git repository", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["hooks", "install"], { cwd: tmp });
    // A PRECONDITION, not a gate: the place to put the hook does not exist
    // yet. Class 1 told an agent to fix its work and retry the same command.
    assert.equal(r.status, 3);
    assert.match(r.stderr, /not a git repository/);
    assert.match(r.stderr, /hint:.*git init/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("hooks install refuses to overwrite without --force", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // A real repository: the hooks directory is asked of git (change 0250) —
    // a folder named `.git` is not one, and in a worktree `.git` is a file.
    spawnSync("git", ["init", "-q"], { cwd: tmp });
    runCli(["hooks", "install"], { cwd: tmp });
    const r = runCli(["hooks", "install"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /already exists/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate warns on oversized capability spec", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "fat"], { cwd: tmp });
    // Append many lines to the spec to cross the 400-line cap
    const specPath = path.join(tmp, ".doctrina", "specs", "fat", "spec.md");
    const padding = "\n" + "padding line\n".repeat(450);
    writeFileSync(specPath, readFileSync(specPath, "utf8") + padding);
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0); // warnings only
    assert.match(r.stdout, /soft cap/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate warns on orphan spec (file present, not in index)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // Hand-create a spec directory bypassing the CLI so the index does not know
    const dir = path.join(tmp, ".doctrina", "specs", "ghost");
    mkdirSync(dir, { recursive: true });
    // Draft, so this stub fails only for the orphan reason the test is about
    // and not for the missing acceptance criteria change 0091 requires of an
    // ACTIVE spec.
    writeFileSync(path.join(dir, "spec.md"),
      "# Spec — ghost\n\n**Status:** draft\n\nbody\n");
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /orphan spec/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate errors on a non-canonical ADR filename", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // Hand-create an ADR with the wrong filename shape (ADR-001-... instead
    // of 0001-...). The Status header is well-formed so only the filename
    // is at fault — the rest of the toolchain would silently ignore it.
    const dir = path.join(tmp, ".doctrina", "decisions");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "ADR-001-jwt.md"),
      "# ADR-001 — JWT\n\n- **Status:** accepted\n- **Date:** 2026-06-13\n",
    );
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /non-canonical ADR filename/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("analyze passes on a well-formed change", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-good", "good change"], { cwd: tmp });
    planTasks(tmp, "0001-good");
    const r = runCli(["analyze", "0001-good"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /the deltas apply cleanly/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("analyze fails while tasks.md still carries the scaffold placeholders", () => {
  // The hollow-change failure mode: `work` opens the change, the agent
  // starts implementing without ever writing the plan, and nothing barks
  // until now. validate warns on every run; analyze (and so change check /
  // close) refuses.
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-hollow", "hollow change"], { cwd: tmp });
    const r = runCli(["analyze", "0001-hollow"], { cwd: tmp });
    assert.equal(r.status, 1, r.stderr || r.stdout);
    assert.match(r.stdout, /scaffold placeholder/);
    const v = runCli(["validate"], { cwd: tmp });
    assert.match(v.stdout, /opened but never planned/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("analyze fails on a change missing a Why section", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-bad", "bad change"], { cwd: tmp });
    // Strip the Why section from proposal.md
    const proposalPath = path.join(tmp, ".doctrina", "changes", "0001-bad", "proposal.md");
    const text = readFileSync(proposalPath, "utf8").replace(/## Why[\s\S]*?(?=## )/, "");
    writeFileSync(proposalPath, text);
    const r = runCli(["analyze", "0001-bad"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /missing "## Why"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("spec new --bug scaffolds the bug-shape template", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["spec", "new", "checkout", "--bug"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const body = readFileSync(path.join(tmp, ".doctrina", "specs", "checkout", "spec.md"), "utf8");
    assert.match(body, /## Current behaviour/);
    assert.match(body, /## Expected behaviour/);
    assert.match(body, /## Unchanged behaviour/);
    assert.match(body, /Type:\*\*\s+bug/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("spec new scaffolds the two-axis status and indexes the implementation state", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["spec", "new", "billing"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const spec = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    // The document axis starts as a draft; the capability axis as planned.
    assert.match(spec, /\*\*Status:\*\*\s+draft/);
    assert.match(spec, /\*\*Implementation:\*\*\s+planned/);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    const entry = index.artifacts.specs.find((s) => s.id === "billing");
    assert.equal(entry.status, "draft");
    assert.equal(entry.implementation, "planned");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("spec new scaffolds the MVP/Future maturity boundary and an unverified acceptance criterion", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const spec = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    // The maturity boundary separates committed MVP from aspiration.
    assert.match(spec, /## Maturity/);
    assert.match(spec, /MVP \(committed\)/);
    assert.match(spec, /Future \(aspirational/);
    // Acceptance criteria default to explicit, unproven debt.
    assert.match(spec, /\[unverified\]/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate warns when an active spec is still Implementation: planned (inventory claim)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    // Promote the document to active while the capability is still planned —
    // exactly the divergence the framework must surface.
    writeFileSync(specPath, readFileSync(specPath, "utf8").replace(/^\*\*Status:\*\*\s+draft/m, "**Status:** active"));
    runCli(["index", "rebuild"], { cwd: tmp }); // sync the index so only the honesty warning remains
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0); // warning only
    assert.match(r.stdout, /Status is "active" but Implementation is "planned"/);
    assert.match(r.stdout, /inventory claim/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate stays quiet when an active+planned spec records an explicit gap note", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    let body = readFileSync(specPath, "utf8")
      .replace(/^\*\*Status:\*\*\s+draft/m, "**Status:** active")
      .replace(/^\*\*Implementation:\*\*\s+planned/m, "**Implementation:** planned — backend deferred to Q3, see ADR 0007");
    writeFileSync(specPath, body);
    runCli(["index", "rebuild"], { cwd: tmp }); // sync the index so drift doesn't mask the honesty check
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0);
    assert.ok(!/inventory claim/.test(r.stdout), "an explicit note is the deliberate-gap escape hatch");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate warns on a stale Markdown link inside a spec", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    writeFileSync(
      specPath,
      readFileSync(specPath, "utf8") + "\n\nSee [dead link](./does/not/exist.md) for details.\n",
    );
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0); // warning only
    assert.match(r.stdout, /references missing path/);
    assert.match(r.stdout, /does\/not\/exist\.md/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("clarify exits 0 on a clean Markdown body", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const filePath = path.join(tmp, "clean.md");
    writeFileSync(
      filePath,
      "# Clean\n\nThe system shall enforce a quota of 100 requests per minute.\n\n## Acceptance criteria\n\n1. Returns HTTP 429 above 100 requests/min.\n",
    );
    const r = runCli(["clarify", "clean.md"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /no smells found/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("clarify flags weasel words and placeholders", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const filePath = path.join(tmp, "smelly.md");
    writeFileSync(
      filePath,
      "# Smelly\n\nThe system might support quotas.\n\nSome requests will be throttled.\n\nTODO write more.\n",
    );
    const r = runCli(["clarify", "smelly.md"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /weasel "might"/);
    assert.match(r.stdout, /vague "Some"/i);
    assert.match(r.stdout, /placeholder "TODO"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("clarify flags empty Acceptance criteria section", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const filePath = path.join(tmp, "empty.md");
    writeFileSync(
      filePath,
      "# Empty\n\n## Acceptance criteria\n\n## Next\n\nMore content.\n",
    );
    const r = runCli(["clarify", "empty.md"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /empty-section "Acceptance criteria"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("templates list enumerates shipped templates", () => {
  const r = runCli(["templates", "list"]);
  assert.equal(r.status, 0, r.stderr || r.stdout);
  assert.match(r.stdout, /AGENTS\.md\.template/);
  assert.match(r.stdout, /spec\.md\.template/);
  assert.match(r.stdout, /adapters\/claude\/CLAUDE\.md\.template/);
});

test("templates check flags a missing recommended section", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // Strip the "## Conventions and boundaries" heading to provoke a finding
    const agentsPath = path.join(tmp, "AGENTS.md");
    const body = readFileSync(agentsPath, "utf8").replace(/^## Conventions and boundaries\b.*$/m, "<!-- stripped -->");
    writeFileSync(agentsPath, body);
    const r = runCli(["templates", "check"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /missing recommended section "## Conventions and boundaries"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("skill new scaffolds a skill with frontmatter and indexes it", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["skill", "new", "db-migration"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const body = readFileSync(path.join(tmp, ".doctrina", "skills", "db-migration.md"), "utf8");
    assert.match(body, /^---/);
    assert.match(body, /name: db-migration/);
    assert.match(body, /description:/);
    assert.match(body, /when:/);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.ok(index.artifacts.skills?.find((s) => s.id === "db-migration"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("skill list enumerates skills with descriptions", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["skill", "new", "first-skill"], { cwd: tmp });
    runCli(["skill", "new", "second-skill"], { cwd: tmp });
    const r = runCli(["skill", "list"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /first-skill/);
    assert.match(r.stdout, /second-skill/);
    assert.match(r.stdout, /2 skills/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate flags a skill missing the description frontmatter", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const dir = path.join(tmp, ".doctrina", "skills");
    mkdirSync(dir, { recursive: true });
    // Well-formed except for the missing `description`: the H1 is there so
    // this fixture fails for the ONE reason the test is about, and not for
    // the empty/untitled-artifact error change 0087 added.
    writeFileSync(
      path.join(dir, "broken.md"),
      "---\nname: broken\nwhen: never\n---\n\n# Skill — broken\n\nBody without description frontmatter.\n",
    );
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0); // warnings, not errors
    assert.match(r.stdout, /missing required frontmatter field "description"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("decision new creates next sequential ADR", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["decision", "new", "Adopt Postgres for primary store"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.ok(existsSync(path.join(tmp, ".doctrina", "decisions", "0001-adopt-postgres-for-primary-store.md")));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("decision supersede rewrites old Status and links both ADRs", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Use SQLite for v0"], { cwd: tmp });
    // Only an accepted decision is superseded (change 0109).
    writeAdrBody(tmp);
    assert.equal(runCli(["decision", "accept", "0001"], { cwd: tmp }).status, 0);
    const r = runCli(["decision", "supersede", "0001", "Use Postgres from v1"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);

    const oldAdr = readFileSync(path.join(tmp, ".doctrina", "decisions", "0001-use-sqlite-for-v0.md"), "utf8");
    assert.match(oldAdr, /\*\*Status:\*\*\s+superseded by 0002/);
    assert.match(oldAdr, /\*\*Superseded by:\*\*\s+0002/);

    const newAdr = readFileSync(path.join(tmp, ".doctrina", "decisions", "0002-use-postgres-from-v1.md"), "utf8");
    assert.match(newAdr, /\*\*Supersedes:\*\*\s+0001/);

    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    const oldEntry = index.artifacts.decisions.find((d) => d.id === "0001");
    const newEntry = index.artifacts.decisions.find((d) => d.id === "0002");
    assert.equal(oldEntry.status, "superseded by 0002");
    assert.equal(oldEntry.superseded_by, "0002");
    assert.equal(newEntry.supersedes, "0001");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("decision supersede refuses an already-superseded ADR", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "First take"], { cwd: tmp });
    writeAdrBody(tmp);
    assert.equal(runCli(["decision", "accept", "0001"], { cwd: tmp }).status, 0);
    runCli(["decision", "supersede", "0001", "Second take"], { cwd: tmp });
    const r = runCli(["decision", "supersede", "0001", "Third take"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /already superseded/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change apply with a MODIFIED delta stays proposed and reports manual merge", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    runCli(["change", "new", "0001-tweak", "tweak billing"], { cwd: tmp });

    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001-tweak", "specs", "billing", "delta.md");
    mkdirSync(path.dirname(deltaPath), { recursive: true });
    writeFileSync(
      deltaPath,
      "# Spec Delta — capability: billing\n\n**Operation:** MODIFIED\n**Target spec on apply:** `.doctrina/specs/billing/spec.md`\n\n---\n\nNew requirement text to merge by hand.\n",
    );

    planTasks(tmp, "0001-tweak");

    const apply = runCli(["change", "apply", "0001-tweak"], { cwd: tmp });
    assert.equal(apply.status, 0, apply.stderr || apply.stdout);
    assert.match(apply.stdout, /manual\[MODIFIED\]/);

    // The target spec body is untouched and the proposal does not flip.
    const spec = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    assert.ok(!spec.includes("New requirement text"));
    const proposal = readFileSync(path.join(tmp, ".doctrina", "changes", "0001-tweak", "proposal.md"), "utf8");
    assert.match(proposal, /\*\*Status:\*\*\s+proposed/);
    assert.ok(!/\*\*Applied:\*\*/.test(proposal));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change apply with a MODIFIED ops block mutates the spec and keeps the index in sync", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    runCli(["change", "new", "0001-ops", "verify billing"], { cwd: tmp });

    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001-ops", "specs", "billing", "delta.md");
    mkdirSync(path.dirname(deltaPath), { recursive: true });
    writeFileSync(
      deltaPath,
      [
        "# Spec Delta — capability: billing",
        "",
        "**Operation:** MODIFIED",
        "**Target spec on apply:** `.doctrina/specs/billing/spec.md`",
        "",
        "---",
        "",
        "Flip the first criterion and stamp the capability built.",
        "",
        "```ops",
        "set-header Implementation: verified",
        "bump-version minor",
        "set-criterion 1: verified",
        "append-criterion [unverified] Emits a receipt — verified by `test/receipt.test.js`.",
        "```",
        "",
      ].join("\n"),
    );

    planTasks(tmp, "0001-ops");

    const apply = runCli(["change", "apply", "0001-ops"], { cwd: tmp });
    assert.equal(apply.status, 0, apply.stderr || apply.stdout);
    assert.match(apply.stdout, /applied\[MODIFIED\]/);

    // The ops were applied mechanically to the target spec.
    const spec = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    assert.match(spec, /\*\*Implementation:\*\* verified/);
    assert.match(spec, /\*\*Version:\*\* 0\.2\.0/);
    assert.match(spec, /1\. \[verified\]/);
    assert.match(spec, /2\. \[unverified\] Emits a receipt/);

    // The proposal flips to applied and the index follows the mutated spec
    // (the bumped version must land in index.json — no manual lockstep edit).
    const proposal = readFileSync(path.join(tmp, ".doctrina", "changes", "0001-ops", "proposal.md"), "utf8");
    assert.match(proposal, /\*\*Status:\*\*\s+applied/);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.equal(index.artifacts.specs.find((s) => s.id === "billing").version, "0.2.0");
    const check = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(check.status, 0, check.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change apply refuses a MODIFIED ops block with an error and leaves the spec untouched", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    runCli(["change", "new", "0001-bad", "bad ops"], { cwd: tmp });

    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001-bad", "specs", "billing", "delta.md");
    mkdirSync(path.dirname(deltaPath), { recursive: true });
    writeFileSync(
      deltaPath,
      "# Spec Delta — capability: billing\n\n**Operation:** MODIFIED\n**Target spec on apply:** `.doctrina/specs/billing/spec.md`\n\n---\n\n```ops\nset-header Nope: x\nset-criterion 1: verified\n```\n",
    );

    const before = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    planTasks(tmp, "0001-bad");
    const apply = runCli(["change", "apply", "0001-bad"], { cwd: tmp });
    assert.equal(apply.status, 1, apply.stdout);
    // Since change 0095 the refusal comes from the STRUCTURE gate rather than
    // from apply's own ops execution: the pre-flight now runs the dry-run, so
    // an unappliable block is caught before apply starts. The subject of this
    // test is unchanged — it refuses, and the spec is untouched — so the
    // assertion accepts either voice and keeps naming the offending op.
    assert.match(apply.stdout + apply.stderr, /operation error|op errors? \(apply would refuse\)/);
    assert.match(apply.stdout + apply.stderr, /Nope/);
    // All-or-nothing: the failing op set is refused, the spec is unchanged
    // byte-for-byte, and the proposal does not flip.
    const after = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    assert.equal(after, before);
    const proposal = readFileSync(path.join(tmp, ".doctrina", "changes", "0001-bad", "proposal.md"), "utf8");
    assert.match(proposal, /\*\*Status:\*\*\s+proposed/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change abandon removes the folder and index entry and records the ledger", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-dead", "dead end"], { cwd: tmp });
    assert.ok(existsSync(path.join(tmp, ".doctrina", "changes", "0001-dead")));

    // --force is now required off a terminal: abandoning deletes work with
    // no undo, and silence is not consent (C9).
    const r = runCli(["change", "abandon", "0001-dead", "--reason", "superseded by 0002", "--force"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.ok(!existsSync(path.join(tmp, ".doctrina", "changes", "0001-dead")));

    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.ok(!index.artifacts.changes.find((ch) => ch.id === "0001-dead"));

    const ledger = readFileSync(path.join(tmp, ".doctrina", "changes", "archive", "LEDGER.md"), "utf8");
    assert.match(ledger, /0001-dead — abandoned — superseded by 0002/);

    const check = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(check.status, 0, check.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("skill sync copies frontmatter description into index.json", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["skill", "new", "db-migration"], { cwd: tmp });
    // User fills in the frontmatter description by hand.
    const skillPath = path.join(tmp, ".doctrina", "skills", "db-migration.md");
    const edited = readFileSync(skillPath, "utf8").replace(
      /^description:.*$/m,
      "description: Run schema migrations safely with rollback steps",
    );
    writeFileSync(skillPath, edited);

    const r = runCli(["skill", "sync"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /1 skill synced/);

    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    const entry = index.artifacts.skills.find((s) => s.id === "db-migration");
    assert.equal(entry.description, "Run schema migrations safely with rollback steps");

    // Second run is a no-op.
    const again = runCli(["skill", "sync"], { cwd: tmp });
    assert.equal(again.status, 0);
    assert.match(again.stdout, /0 skills synced/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate warns when a skill description drifts from index.json", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["skill", "new", "deploy"], { cwd: tmp });
    const skillPath = path.join(tmp, ".doctrina", "skills", "deploy.md");
    const edited = readFileSync(skillPath, "utf8").replace(
      /^description:.*$/m,
      "description: Ship a release to production",
    );
    writeFileSync(skillPath, edited);
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0); // warning only
    assert.match(r.stdout, /description differs from index\.json/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate errors on index metadata drift and --fix resolves it (G5)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    writeFileSync(
      specPath,
      readFileSync(specPath, "utf8").replace(/^\*\*Version:\*\*\s+\S+/m, "**Version:** 0.2.0"),
    );

    // validate is now the single source of drift truth: a drifted index is an
    // error, not a pass-with-warning (G5 — it used to say "all checks passed"
    // while `index rebuild --check` flagged drift).
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /specs "billing" metadata differs from its file/);
    assert.match(r.stdout, /validate --fix/);

    // --fix regenerates the index from the tree and validate goes green.
    const fix = runCli(["validate", "--fix"], { cwd: tmp });
    assert.equal(fix.status, 0, fix.stdout);
    assert.match(fix.stdout, /rebuilt .doctrina[\\/]index\.json/);
    const after = runCli(["validate"], { cwd: tmp });
    assert.equal(after.status, 0, after.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("spec set edits headers, bumps the version, and resyncs the index (G8)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });

    const r = runCli(
      ["spec", "set", "billing", "--implementation", "verified — `src/billing.js`", "--status", "active", "--bump", "minor"],
      { cwd: tmp },
    );
    assert.equal(r.status, 0, r.stderr || r.stdout);

    const spec = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    assert.match(spec, /\*\*Implementation:\*\* verified — `src\/billing\.js`/);
    assert.match(spec, /\*\*Status:\*\* active/);
    assert.match(spec, /\*\*Version:\*\* 0\.2\.0/);

    // The index is resynced in the same step — no manual lockstep, no drift.
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    const entry = index.artifacts.specs.find((s) => s.id === "billing");
    assert.equal(entry.version, "0.2.0");
    assert.ok(entry.implementation.startsWith("verified"));
    const check = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(check.status, 0, check.stdout);
    // validate is green: the headers and index agree.
    assert.equal(runCli(["validate"], { cwd: tmp }).status, 0);

    // No-op guard: spec set with no edit flags is a usage error.
    assert.equal(runCli(["spec", "set", "billing"], { cwd: tmp }).status, 2);
    // Unknown spec: a clear failure, no write.
    assert.equal(runCli(["spec", "set", "ghost", "--bump", "patch"], { cwd: tmp }).status, 2);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("index rebuild syncs a drifted spec version and --check gates it", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });

    // Drift: bump the Version header on disk without touching the index.
    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    writeFileSync(specPath, readFileSync(specPath, "utf8").replace(/^\*\*Version:\*\*\s+\S+/m, "**Version:** 0.3.0"));

    const check = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(check.status, 1);
    assert.match(check.stdout, /billing.*metadata differs/);

    const rebuild = runCli(["index", "rebuild"], { cwd: tmp });
    assert.equal(rebuild.status, 0, rebuild.stderr || rebuild.stdout);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.equal(index.artifacts.specs.find((s) => s.id === "billing").version, "0.3.0");

    const clean = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(clean.status, 0, clean.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("index rebuild adopts artifacts created outside the CLI", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const dir = path.join(tmp, ".doctrina", "specs", "ghost");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "spec.md"),
      "# Spec — Ghost\n\n**Capability:** ghost\n**Status:** active\n**Last updated:** 2026-06-10\n**Version:** 0.2.0\n\nbody\n",
    );
    const r = runCli(["index", "rebuild"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    const ghost = index.artifacts.specs.find((s) => s.id === "ghost");
    assert.ok(ghost);
    assert.equal(ghost.version, "0.2.0");
    assert.equal(ghost.last_updated, "2026-06-10");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("next walks the change lifecycle: tasks -> apply -> archive -> clear", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // Specced first: an unspecced project is sent to the bootstrap door
    // (change 0066), which is not what this lifecycle test is about.
    runCli(["spec", "new", "core"], { cwd: tmp });
    runCli(["index", "rebuild"], { cwd: tmp });

    // Fresh project: no change open.
    let r = runCli(["next"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.doesNotMatch(r.stdout, /open task|change apply|change archive/, r.stdout);

    // Open change with unchecked tasks.
    runCli(["change", "new", "0001-x", "do x"], { cwd: tmp });
    r = runCli(["next"], { cwd: tmp });
    assert.match(r.stdout, /open task/);
    assert.match(r.stdout, /0001-x\/tasks\.md/);

    // Tasks done + a delta present: suggests the check, then the close.
    planTasks(tmp, "0001-x");
    const tasksPath = path.join(tmp, ".doctrina", "changes", "0001-x", "tasks.md");
    writeFileSync(tasksPath, readFileSync(tasksPath, "utf8").replaceAll("- [ ]", "- [x]"));
    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001-x", "specs", "core", "delta.md");
    mkdirSync(path.dirname(deltaPath), { recursive: true });
    writeFileSync(
      deltaPath,
      "# Spec Delta — capability: core\n\n**Operation:** ADDED\n**Target spec on apply:** `.doctrina/specs/core/spec.md`\n\n---\n\n# Spec — Core\n\nbody\n",
    );
    r = runCli(["next"], { cwd: tmp });
    assert.match(r.stdout, /doctrina change check 0001-x, then doctrina close 0001-x/);

    // Applied but not archived.
    planTasks(tmp, "0001-x");
    runCli(["change", "apply", "0001-x"], { cwd: tmp });
    r = runCli(["next"], { cwd: tmp });
    assert.match(r.stdout, /doctrina close 0001-x — applied but not archived/);

    // Archived: the change lifecycle is clear again. The tree itself is not —
    // applying the delta created a spec with no criteria and no build gate, and
    // `next` reports those too since change 0064. This test is about the
    // lifecycle, so it asserts the lifecycle actions are gone.
    completeChange(tmp, "0001-x"); // clear the 3.3 verification gate
    runCli(["change", "archive", "0001-x"], { cwd: tmp });
    r = runCli(["next"], { cwd: tmp });
    assert.doesNotMatch(r.stdout, /open task|change apply|change archive/, r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("next flags ADRs stuck in proposed status", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Adopt Postgres"], { cwd: tmp });
    const r = runCli(["next"], { cwd: tmp });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /review ADR 0001/);
    assert.match(r.stdout, /doctrina decision accept 0001, or supersede/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change check --verbose renders a unified diff for MODIFIED deltas", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    runCli(["change", "new", "0001-tweak", "tweak billing"], { cwd: tmp });

    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    writeFileSync(specPath, "# Spec — billing\n\nThe system shall bill monthly.\n");
    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001-tweak", "specs", "billing", "delta.md");
    mkdirSync(path.dirname(deltaPath), { recursive: true });
    writeFileSync(
      deltaPath,
      "# Spec Delta — capability: billing\n\n**Operation:** MODIFIED\n**Target spec on apply:** `.doctrina/specs/billing/spec.md`\n\n---\n\nThe system shall bill weekly.\n",
    );

    // The preview `change diff` printed until its removal (change 0175). The
    // check may still refuse the unwritten proposal; the preview is the point.
    const r = runCli(["change", "check", "0001-tweak", "--verbose"], { cwd: tmp });
    assert.match(r.stdout, /MODIFIED .*billing\/spec\.md/);
    assert.match(r.stdout, /@@ /);
    assert.match(r.stdout, /\+The system shall bill weekly\./);
    assert.match(r.stdout, /-The system shall bill monthly\./);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change check --verbose summarises ADDED deltas without diffing", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-add", "add core"], { cwd: tmp });
    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001-add", "specs", "core", "delta.md");
    mkdirSync(path.dirname(deltaPath), { recursive: true });
    writeFileSync(
      deltaPath,
      "# Spec Delta — capability: core\n\n**Operation:** ADDED\n**Target spec on apply:** `.doctrina/specs/core/spec.md`\n\n---\n\n# Spec — Core\n\nbody\n",
    );
    const r = runCli(["change", "check", "0001-add", "--verbose"], { cwd: tmp });
    assert.match(r.stdout, /ADDED .*core\/spec\.md \(\+\d+ lines\)/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("metrics derives counts from local git history and --save snapshots", () => {
  const tmp = makeTempProject();
  const gitEnv = ["-c", "user.email=t@example.com", "-c", "user.name=T", "-c", "commit.gpgsign=false"];
  const sh = (args) => spawnSync("git", [...gitEnv, ...args], { cwd: tmp, encoding: "utf8" });
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    sh(["init", "-q"]);
    writeFileSync(path.join(tmp, "a.txt"), "one\n");
    sh(["add", "."]);
    sh(["commit", "-q", "-m", "feat: first"]);
    writeFileSync(path.join(tmp, "a.txt"), "two\n");
    sh(["add", "."]);
    sh(["commit", "-q", "-m", "fix: second"]);
    sh(["commit", "-q", "--allow-empty", "-m", 'Revert "feat: first"']);

    const r = runCli(["metrics", "--since", "30"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /commits\s+3/);
    assert.match(r.stdout, /reverts\s+1/);
    assert.match(r.stdout, /re-edit rate/);
    assert.match(r.stdout, /top churn:/);

    const save = runCli(["metrics", "--since", "30", "--save"], { cwd: tmp });
    assert.equal(save.status, 0, save.stderr || save.stdout);
    const files = readFileSync(
      path.join(tmp, ".doctrina", "metrics", new Date().toISOString().slice(0, 10) + ".json"),
      "utf8",
    );
    const snap = JSON.parse(files);
    assert.equal(snap.commits, 3);
    assert.equal(snap.reverts, 1);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("metrics reports 'nothing to measure' outside a git repository", () => {
  // Widened past the audit's empty-history case: `report`, `review` and
  // `skill suggest` all already answered "nothing to measure" and exited 0
  // in BOTH first-run states. metrics was the outlier in both, so it now
  // matches the family — absence of history is an answer, not a failure.
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["metrics"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /not a git repository/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate flags EARS grammar-shape violations per section", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const dir = path.join(tmp, ".doctrina", "specs", "billing");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "spec.md"),
      [
        "# Spec — billing",
        "",
        "**Capability:** billing",
        "**Status:** active",
        "**Last updated:** 2026-06-11",
        "**Version:** 0.1.0",
        "",
        "## Requirements (EARS)",
        "",
        "### Ubiquitous",
        "",
        "- When a payment arrives, the system shall record it.",
        "- The system shall store amounts in cents.",
        "",
        "### Event-driven",
        "",
        "- The system records refunds.",
        "",
        "### Optional",
        "",
        "- Where webhooks are configured, the system may notify them.",
        "",
        "## Acceptance criteria",
        "",
        "1. Amounts round-trip without precision loss.",
        "",
      ].join("\n"),
    );
    runCli(["index", "rebuild"], { cwd: tmp });
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0); // warnings only
    assert.match(r.stdout, /event-shaped requirement.*move to ### Event-driven/);
    assert.match(r.stdout, /expected "When <trigger>, the system shall \.\.\."/);
    assert.ok(!/Optional:/.test(r.stdout), "well-formed Optional must not warn");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change archive appends a one-line summary to the ledger", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });

    runCli(["change", "new", "0001-a", "first thing"], { cwd: tmp });
    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001-a", "specs", "core", "delta.md");
    mkdirSync(path.dirname(deltaPath), { recursive: true });
    writeFileSync(
      deltaPath,
      "# Spec Delta — capability: core\n\n**Operation:** ADDED\n**Target spec on apply:** `.doctrina/specs/core/spec.md`\n\n---\n\n# Spec — Core\n\nbody\n",
    );
    planTasks(tmp, "0001-a");
    runCli(["change", "apply", "0001-a"], { cwd: tmp });
    completeChange(tmp, "0001-a");
    runCli(["change", "archive", "0001-a"], { cwd: tmp });

    const ledgerPath = path.join(tmp, ".doctrina", "changes", "archive", "LEDGER.md");
    assert.ok(existsSync(ledgerPath));
    let ledger = readFileSync(ledgerPath, "utf8");
    assert.match(ledger, /- \d{4}-\d{2}-\d{2} — 0001-a — first thing \(specs: core ADDED\)/);

    runCli(["change", "new", "0002-b", "second thing"], { cwd: tmp });
    planTasks(tmp, "0002-b");
    runCli(["change", "apply", "0002-b"], { cwd: tmp });
    completeChange(tmp, "0002-b");
    runCli(["change", "archive", "0002-b"], { cwd: tmp });
    ledger = readFileSync(ledgerPath, "utf8");
    assert.match(ledger, /0001-a — first thing/);
    assert.match(ledger, /0002-b — second thing/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("templates update previews by default and applies with --write", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const agentsPath = path.join(tmp, "AGENTS.md");
    writeFileSync(
      agentsPath,
      readFileSync(agentsPath, "utf8").replace(/^## Conventions and boundaries\b.*$/m, "<!-- stripped -->"),
    );

    const preview = runCli(["templates", "update"], { cwd: tmp });
    assert.equal(preview.status, 1);
    assert.match(preview.stdout, /would.*AGENTS\.md: append stub section "## Conventions and boundaries"/);
    assert.ok(!readFileSync(agentsPath, "utf8").includes("added by doctrina upgrade"));

    const applied = runCli(["templates", "update", "--write"], { cwd: tmp });
    assert.equal(applied.status, 0, applied.stderr || applied.stdout);
    const body = readFileSync(agentsPath, "utf8");
    assert.match(body, /## Conventions and boundaries\n\n<!-- added by doctrina upgrade — fill in -->/);

    const check = runCli(["templates", "check"], { cwd: tmp });
    assert.equal(check.status, 0, check.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate applies size caps to nested AGENTS.md files", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const nestedDir = path.join(tmp, "services", "billing");
    mkdirSync(nestedDir, { recursive: true });
    writeFileSync(path.join(nestedDir, "AGENTS.md"), "line\n".repeat(210));
    let r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /services\/billing\/AGENTS\.md is 210 lines \(>200, hard limit\)/);

    writeFileSync(path.join(nestedDir, "AGENTS.md"), "line\n".repeat(160));
    r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /services\/billing\/AGENTS\.md is 160 lines \(>150 soft limit\)/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("context prints the read-order pack and lists skills on demand", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    runCli(["decision", "new", "Use Postgres"], { cwd: tmp });
    writeAdrBody(tmp);
    runCli(["decision", "accept", "0001"], { cwd: tmp });
    runCli(["skill", "new", "db-migration"], { cwd: tmp });

    // --full: the read order including AGENTS.md, which the lean default
    // leaves out (change 0216).
    const r = runCli(["context", "billing", "--full"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const out = r.stdout;
    // Read order: AGENTS.md before product.md before the spec before the ADR.
    const order = ["AGENTS.md", ".doctrina/product.md", "specs/billing/spec.md", "0001-use-postgres"]
      .map((needle) => out.indexOf(needle));
    assert.ok(order.every((i) => i >= 0), out);
    assert.deepEqual(order, [...order].sort((a, b) => a - b), "pack must follow the read order");
    // Skills are on-demand: listed by name, body not in the pack.
    assert.match(out, /On-demand skills/);
    assert.match(out, /db-migration/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// THIS TEST FAILS ON macOS WITH NODE 20.12 AND NOWHERE ELSE.
//
// Not on Linux, not on Windows, not on macOS with Node 22 — only that one
// intersection, and it has been red in CI since at least 2026-08-06. What the
// log showed was a pack that ended after AGENTS.md, with no `.doctrina/
// product.md` section, and a one-line assertion failure that could not say
// which of five possible links had broken: init, the file on disk, the scoped
// run, the concat run, or the rendering.
//
// A symlinked working directory — the obvious suspect, since macOS resolves
// `/var/folders/...` to `/private/var/...` — was reproduced on Linux and did
// NOT reproduce the failure, so that hypothesis is ruled out.
//
// Without a macOS runner the cause cannot be settled here. What CAN be done is
// make the next macOS run name it: every link is checked in order, and the
// first broken one says what it is and what it found. The assertions below are
// the same promise as before, taken apart.
test("context excludes non-accepted ADRs and --concat prints contents", () => {
  const tmp = makeTempProject();
  try {
    const init = runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    assert.equal(init.status, 0, `init failed: ${init.stdout}${init.stderr}`);

    // Link 1: the pack cannot carry what was never written.
    const productPath = path.join(tmp, ".doctrina", "product.md");
    assert.ok(existsSync(productPath),
      `init wrote no .doctrina/product.md; the tree is: ${readdirSync(path.join(tmp, ".doctrina")).join(", ")}`);

    runCli(["decision", "new", "Still proposed"], { cwd: tmp });
    const r = runCli(["context"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.ok(!r.stdout.includes("still-proposed"), "proposed ADRs stay out of the pack");

    // Link 2: the scoped listing must already name product.md. If it does not,
    // the fault is in ASSEMBLY and --concat is downstream of it.
    assert.match(r.stdout, /product\.md/,
      `the pack listing omits product.md entirely:\n${r.stdout}`);

    const concat = runCli(["context", "--concat", "--full"], { cwd: tmp });
    assert.equal(concat.status, 0, concat.stderr || concat.stdout);

    // Link 3: rendering. Compare the section headers the pack actually printed,
    // so a failure shows the list instead of one missing regex.
    const headers = concat.stdout.split("\n").filter((l) => l.startsWith("====="));
    assert.match(concat.stdout, /===== AGENTS\.md \(root rules\) =====/,
      `sections printed: ${JSON.stringify(headers)}`);
    assert.match(concat.stdout, /===== \.doctrina\/product\.md/,
      `product.md is on disk and in the listing, but --concat printed: ${JSON.stringify(headers)}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("search finds terms grouped by category and exits 0 on no match", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    writeFileSync(specPath, readFileSync(specPath, "utf8") + "\nThe system shall support SAML single sign-on.\n");

    const hit = runCli(["search", "saml"], { cwd: tmp });
    assert.equal(hit.status, 0, hit.stderr || hit.stdout);
    assert.match(hit.stdout, /specs/);
    assert.match(hit.stdout, /billing\/spec\.md:\d+: The system shall support SAML/);

    const miss = runCli(["search", "kerberos"], { cwd: tmp });
    assert.equal(miss.status, 0);
    assert.match(miss.stdout, /no matches/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("spec list and decision list enumerate artifacts", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    runCli(["decision", "new", "Use Postgres"], { cwd: tmp });

    const specs = runCli(["spec", "list"], { cwd: tmp });
    assert.equal(specs.status, 0, specs.stderr || specs.stdout);
    // A fresh scaffold is an honest draft of a planned capability — the
    // two axes (document status, implementation state) print side by side.
    assert.match(specs.stdout, /billing\s+0\.1\.0\s+draft\s+planned/);
    assert.match(specs.stdout, /1 spec/);

    const decisions = runCli(["decision", "list"], { cwd: tmp });
    assert.equal(decisions.status, 0, decisions.stderr || decisions.stdout);
    assert.match(decisions.stdout, /0001\s+proposed\s+\d{4}-\d{2}-\d{2}\s+Use Postgres/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("decision accept flips proposed to accepted and refuses anything else", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Use Postgres"], { cwd: tmp });

    writeAdrBody(tmp);

    const r = runCli(["decision", "accept", "0001"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const adr = readFileSync(path.join(tmp, ".doctrina", "decisions", "0001-use-postgres.md"), "utf8");
    assert.match(adr, /\*\*Status:\*\*\s+accepted/);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.equal(index.artifacts.decisions.find((d) => d.id === "0001").status, "accepted");

    writeAdrBody(tmp);

    const again = runCli(["decision", "accept", "0001"], { cwd: tmp });
    assert.equal(again.status, 1);
    assert.match(again.stderr, /not "proposed"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("clarify --all sweeps living documents in one pass", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const clean = runCli(["clarify", "--all"], { cwd: tmp });
    assert.equal(clean.status, 0, clean.stdout);
    assert.match(clean.stdout, /no smells in \d+ living document/);

    runCli(["spec", "new", "billing"], { cwd: tmp });
    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    writeFileSync(specPath, readFileSync(specPath, "utf8") + "\nThe system might support quotas. TODO decide.\n");
    const dirty = runCli(["clarify", "--all"], { cwd: tmp });
    assert.equal(dirty.status, 1);
    assert.match(dirty.stdout, /billing\/spec\.md:\d+: weasel "might"/);
    assert.match(dirty.stdout, /placeholder "TODO"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("coverage reports criteria with linked evidence and --strict gates the gap", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // A real artifact a criterion can cite as evidence.
    mkdirSync(path.join(tmp, "src"), { recursive: true });
    writeFileSync(path.join(tmp, "src", "quota.js"), "export const limit = 100;\n");
    const dir = path.join(tmp, ".doctrina", "specs", "billing");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "spec.md"),
      [
        "# Spec — billing",
        "",
        "**Capability:** billing",
        "**Status:** active",
        "**Implementation:** partial",
        "",
        "## Acceptance criteria",
        "",
        "1. Enforces the quota — implemented by `src/quota.js`.",
        "2. Refunds are recorded somewhere.",
        "3. Cites a file that is missing — see `src/ghost.js`.",
        "",
      ].join("\n"),
    );

    // Report mode: always exits 0, exposes the gap.
    const report = runCli(["coverage"], { cwd: tmp });
    assert.equal(report.status, 0, report.stderr || report.stdout);
    assert.match(report.stdout, /billing\s+1\/3 criteria/);
    assert.match(report.stdout, /#2  no evidence linked/);
    assert.match(report.stdout, /#3  evidence not found on disk: `src\/ghost\.js`/);
    assert.match(report.stdout, /1 of 3 acceptance criteria/);

    // Gate mode: a bare or dangling criterion fails CI.
    const strict = runCli(["coverage", "--strict"], { cwd: tmp });
    assert.equal(strict.status, 1);
    assert.match(strict.stdout, /fail/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("coverage exits 0 under --strict when every criterion cites a real file", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    writeFileSync(path.join(tmp, "app.js"), "ok\n");
    const dir = path.join(tmp, ".doctrina", "specs", "auth");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "spec.md"),
      ["# Spec — auth", "", "## Acceptance criteria", "", "1. Logs a user in — verified by `app.js`.", ""].join("\n"),
    );
    const r = runCli(["coverage", "--strict"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /1 of 1 acceptance criteria.*100%/s);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("coverage flags a criterion whose only proof is a skipped test as conditional (G3)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const testDir = path.join(tmp, "test");
    mkdirSync(testDir, { recursive: true });
    // A fully-skipped suite — exactly the Prisma e2e-offline case the review hit.
    writeFileSync(
      path.join(testDir, "persist.e2e.js"),
      'describe.skip("persistence", () => {\n  it("survives a restart", () => {});\n});\n',
    );
    // A genuinely-running test, for contrast.
    writeFileSync(path.join(testDir, "login.test.js"), 'test("logs in", () => {});\n');
    const dir = path.join(tmp, ".doctrina", "specs", "auth");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "spec.md"),
      [
        "# Spec — auth",
        "",
        "## Acceptance criteria",
        "",
        "1. [verified] Persists across restarts — verified by `test/persist.e2e.js`.",
        "2. [verified] Logs a user in — verified by `test/login.test.js`.",
        "",
      ].join("\n"),
    );

    const report = runCli(["coverage"], { cwd: tmp });
    assert.equal(report.status, 0, report.stderr || report.stdout);
    assert.match(report.stdout, /1 conditional/);
    assert.match(report.stdout, /#1  evidence is a skipped test/);
    // Only criterion 2 (a running test) counts as covered.
    assert.match(report.stdout, /1 of 2 acceptance criteria/);

    // --strict fails on a conditional criterion: a skipped test is not proof.
    const strict = runCli(["coverage", "--strict"], { cwd: tmp });
    assert.equal(strict.status, 1, strict.stdout);
    assert.match(strict.stdout, /fail/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("contract new scaffolds and indexes, and check passes on a consistent contract", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "gateway"], { cwd: tmp }); // a spec the contract can reference
    const n = runCli(["contract", "new", "system"], { cwd: tmp });
    assert.equal(n.status, 0, n.stderr || n.stdout);
    assert.ok(existsSync(path.join(tmp, ".doctrina", "contracts", "system.md")));
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.ok(index.artifacts.contracts.find((ct) => ct.id === "system"));

    writeFileSync(path.join(tmp, ".env.example"), "DATABASE_URL=postgres://localhost/app\n");
    writeFileSync(
      path.join(tmp, ".doctrina", "contracts", "system.md"),
      [
        "# Contract — system", "", "**Status:** active", "",
        "## Ports", "",
        "| Service | Port | Protocol |",
        "|---------|------|----------|",
        "| gateway | 8080 | http |",
        "| feed    | 8081 | ws |", "",
        "## Environment", "",
        "| Variable     | Required | Example |",
        "|--------------|----------|---------|",
        "| DATABASE_URL | yes      | x |", "",
        "## References", "",
        "- `specs/gateway`", "",
      ].join("\n"),
    );
    const chk = runCli(["contract", "check"], { cwd: tmp });
    assert.equal(chk.status, 0, chk.stdout);
    // The static half holds. The runtime half was never declared, so the
    // summary reports it unchecked rather than consistent (change 0056) —
    // this contract has Ports, Environment and References and no Wiring.
    assert.match(chk.stdout, /runtime surface is unchecked/, chk.stdout);
    assert.doesNotMatch(chk.stdout, /1 contract consistent/, chk.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("contract check fails on a port collision and a missing referenced spec", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    mkdirSync(path.join(tmp, ".doctrina", "contracts"), { recursive: true });
    writeFileSync(
      path.join(tmp, ".doctrina", "contracts", "system.md"),
      [
        "# Contract — system", "",
        "## Ports", "",
        "| Service | Port | Protocol |",
        "|---------|------|----------|",
        "| gateway | 8080 | http |",
        "| feed    | 8080 | ws |", "",
        "## References", "",
        "- `specs/missingcap`", "",
      ].join("\n"),
    );
    const r = runCli(["contract", "check"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /port 8080 is claimed by both "gateway" and "feed"/);
    assert.match(r.stdout, /references spec "missingcap".*does not exist/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("contract check warns when a declared env var is absent from .env.example", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    mkdirSync(path.join(tmp, ".doctrina", "contracts"), { recursive: true });
    writeFileSync(path.join(tmp, ".env.example"), "DATABASE_URL=x\n");
    writeFileSync(
      path.join(tmp, ".doctrina", "contracts", "system.md"),
      [
        "# Contract — system", "",
        "## Environment", "",
        "| Variable | Required | Example |",
        "|----------|----------|---------|",
        "| DATABASE_URL | yes | x |",
        "| KAFKA_BROKER | yes | localhost:9092 |", "",
      ].join("\n"),
    );
    const r = runCli(["contract", "check"], { cwd: tmp });
    assert.equal(r.status, 0); // warnings only
    assert.match(r.stdout, /env var KAFKA_BROKER is in the contract but absent from \.env\.example/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate flags an accepted ADR whose cited evidence is missing (decision drift)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Use gRPC for service calls"], { cwd: tmp });
    writeAdrBody(tmp);
    runCli(["decision", "accept", "0001"], { cwd: tmp });
    const adrPath = path.join(tmp, ".doctrina", "decisions", "0001-use-grpc-for-service-calls.md");
    // Cite a proof artifact that does not exist — the decision drifted from
    // the code (the report's gRPC ADR with no .proto in the repo).
    writeFileSync(
      adrPath,
      readFileSync(adrPath, "utf8").replace(/^-\s+\*\*Evidence:\*\*.*$/m, "- **Evidence:** `proto/order.proto`"),
    );
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0); // warning only
    assert.match(r.stdout, /Evidence cites `proto\/order\.proto` which is missing on disk/);
    assert.match(r.stdout, /supersede/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate nudges an accepted ADR with no evidence, and an explicit n/a note silences it", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Adopt event sourcing"], { cwd: tmp });
    writeAdrBody(tmp);
    runCli(["decision", "accept", "0001"], { cwd: tmp });
    const adrPath = path.join(tmp, ".doctrina", "decisions", "0001-adopt-event-sourcing.md");

    // Freshly accepted with the placeholder "—": the nudge fires.
    let r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /accepted ADR cites no implementation evidence/);

    // An explicit "n/a — <why>" note is the deliberate escape hatch.
    writeFileSync(
      adrPath,
      readFileSync(adrPath, "utf8").replace(/^-\s+\*\*Evidence:\*\*.*$/m, "- **Evidence:** n/a — process decision, see AGENTS.md"),
    );
    r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0);
    assert.ok(!/accepted ADR cites no implementation evidence/.test(r.stdout));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate fails when the archive ledger and index.json disagree", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["change", "new", "0001-a", "first thing"], { cwd: tmp });
    planTasks(tmp, "0001-a");
    runCli(["change", "apply", "0001-a"], { cwd: tmp });
    completeChange(tmp, "0001-a");
    runCli(["change", "archive", "0001-a"], { cwd: tmp });

    // While ledger and index agree, validation is clean.
    let r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout);

    // Drop the ledger line — the index still records the archived change.
    const ledgerPath = path.join(tmp, ".doctrina", "changes", "archive", "LEDGER.md");
    const stripped = readFileSync(ledgerPath, "utf8")
      .split(/\r?\n/)
      .filter((l) => !l.includes("0001-a"))
      .join("\n");
    writeFileSync(ledgerPath, stripped);

    r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /0001-a.*missing from changes\/archive\/LEDGER\.md/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("verify runs declared checks and fails when one fails", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    writeFileSync(path.join(tmp, "ok.js"), "process.exit(0)\n");
    writeFileSync(path.join(tmp, "bad.js"), "process.exit(1)\n");
    writeFileSync(
      path.join(tmp, ".doctrina", "verify.json"),
      JSON.stringify({ checks: [
        { name: "alpha", run: "node ok.js" },
        { name: "beta", run: "node bad.js" },
      ] }) + "\n",
    );
    const r = runCli(["verify"], { cwd: tmp });
    assert.equal(r.status, 1, r.stderr); // GATE: a declared check failed
    assert.match(r.stdout, /alpha/);
    assert.match(r.stdout, /beta/);
    assert.match(r.stdout, /fail .*1\/2 checks passed/);
    assert.match(r.stdout, /failed: beta/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("verify exits 0 when every declared check passes", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    writeFileSync(path.join(tmp, "ok.js"), "process.exit(0)\n");
    writeFileSync(
      path.join(tmp, ".doctrina", "verify.json"),
      JSON.stringify({ checks: [{ name: "smoke", run: "node ok.js" }] }) + "\n",
    );
    const r = runCli(["verify"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /ok .*1\/1 checks passed/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("verify errors loudly when nothing is configured", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["verify"], { cwd: tmp });
    // 3 = PRECONDITION: nothing is wrong with the work; this project has
    // never declared a build gate. An agent must not iterate on the code.
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stderr, /no \.doctrina\/verify\.json/);
    assert.match(r.stderr, /verify --init/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("verify --init scaffolds a config and --list shows it without running", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // Some code with no known build, so the starter is the fail-closed
    // example (a repository with no code gets the specs gate, change 0277).
    writeFileSync(path.join(tmp, "app.py"), "print(1)\n");
    const init = runCli(["verify", "--init"], { cwd: tmp });
    assert.equal(init.status, 0, init.stderr || init.stdout);
    assert.ok(existsSync(path.join(tmp, ".doctrina", "verify.json")));
    // --list prints the checks but never executes them (the starter check
    // is `exit 1`, which would fail if run).
    const list = runCli(["verify", "--list"], { cwd: tmp });
    assert.equal(list.status, 0, list.stderr || list.stdout);
    assert.match(list.stdout, /Verify checks/);
    assert.match(list.stdout, /example/);
    // Re-init without --force refuses to clobber.
    const again = runCli(["verify", "--init"], { cwd: tmp });
    assert.equal(again.status, 1);
    assert.match(again.stderr, /already exists/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("verify --clean flags reproducibility footguns and passes once fixed (G4)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });

    // A package whose entry point lives in dist/ with nothing that builds it
    // on install, plus a Prisma dep with no generate hook — both the exact
    // clean-checkout footguns the review hit. --clean needs no verify.json.
    const pkgDir = path.join(tmp, "packages", "api");
    mkdirSync(pkgDir, { recursive: true });
    const writePkg = (obj) =>
      writeFileSync(path.join(pkgDir, "package.json"), JSON.stringify(obj, null, 2) + "\n");
    writePkg({
      name: "api",
      main: "dist/index.js",
      scripts: { build: "tsc" },
      dependencies: { "@prisma/client": "^5.0.0" },
    });

    const bad = runCli(["verify", "--clean"], { cwd: tmp });
    assert.equal(bad.status, 1, bad.stdout);
    assert.match(bad.stdout, /dist\/index\.js` is a build output/);
    assert.match(bad.stdout, /depends on "@prisma\/client"/);

    // Fix both: a prepare script that builds and a postinstall that generates.
    writePkg({
      name: "api",
      main: "dist/index.js",
      scripts: { build: "tsc", prepare: "tsc", postinstall: "prisma generate" },
      dependencies: { "@prisma/client": "^5.0.0" },
    });
    const good = runCli(["verify", "--clean"], { cwd: tmp });
    assert.equal(good.status, 0, good.stdout);
    assert.match(good.stdout, /no reproducibility risks/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate exits 0 on a fresh init", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("--version prints something", () => {
  const r = runCli(["--version"]);
  assert.equal(r.status, 0);
  assert.match(r.stdout.trim(), /\d+\.\d+\.\d+/);
});

test("unknown command exits 2", () => {
  const r = runCli(["nope"]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown command/);
});

test("unknown command typo suggests a similar one", () => {
  const r = runCli(["valdiate"]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /did you mean `doctrina validate`/);
});

test("unknown subcommand suggests a similar one", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["change", "aply", "0001"], { cwd: tmp });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /did you mean `doctrina change apply`/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init --from copies AGENTS.md base content", () => {
  const tmp = makeTempProject();
  const conv = makeTempProject();
  try {
    writeFileSync(path.join(conv, "AGENTS.md"), "# House conventions\n\nUse uv.\nDo not touch /legacy.\n");
    const r = runCli(
      ["init", "--non-interactive", "--project-name", "Acme", "--from", conv],
      { cwd: tmp },
    );
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const body = readFileSync(path.join(tmp, "AGENTS.md"), "utf8");
    assert.match(body, /House conventions/);
    assert.match(body, /Project-specific/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
    rmSync(conv, { recursive: true, force: true });
  }
});

test("init --from with missing path errors out cleanly", () => {
  const tmp = makeTempProject();
  try {
    const r = runCli(
      ["init", "--non-interactive", "--project-name", "Acme", "--from", "/nonexistent/path"],
      { cwd: tmp },
    );
    assert.equal(r.status, 1);
    assert.match(r.stderr, /--from path is not a directory/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("intake <file> stores the description verbatim and prints the playbook", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    writeFileSync(path.join(tmp, "desc.md"), "Build a shop with login, catalog, and checkout.\n");
    const r = runCli(["intake", "desc.md"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const intake = readFileSync(path.join(tmp, ".doctrina", "intake.md"), "utf8");
    assert.match(intake, /\*\*Status:\*\*\s+pending/);
    assert.match(intake, /Build a shop with login, catalog, and checkout\./);
    assert.match(r.stdout, /Bootstrap playbook/);
    assert.match(r.stdout, /doctrina spec new <capability>/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("intake --text stores an inline description", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["intake", "--text", "A CLI that tracks habits."], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const intake = readFileSync(path.join(tmp, ".doctrina", "intake.md"), "utf8");
    assert.match(intake, /A CLI that tracks habits\./);
    assert.match(intake, /Source:\*\*\s+inline/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("intake reprints the playbook when pending and errors when absent", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const noneYet = runCli(["intake"], { cwd: tmp });
    assert.equal(noneYet.status, 3, noneYet.stderr); // PRECONDITION: no intake yet
    assert.match(noneYet.stderr, /no intake found/);

    runCli(["intake", "--text", "thing"], { cwd: tmp });
    const reprint = runCli(["intake"], { cwd: tmp });
    assert.equal(reprint.status, 0, reprint.stderr || reprint.stdout);
    assert.match(reprint.stdout, /Bootstrap playbook/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("intake refuses to overwrite an existing intake without --force", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["intake", "--text", "first"], { cwd: tmp });
    const second = runCli(["intake", "--text", "second"], { cwd: tmp });
    assert.equal(second.status, 1);
    assert.match(second.stderr, /already exists/);
    const forced = runCli(["intake", "--text", "second", "--force"], { cwd: tmp });
    assert.equal(forced.status, 0, forced.stderr || forced.stdout);
    assert.match(readFileSync(path.join(tmp, ".doctrina", "intake.md"), "utf8"), /second/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init --intake stores the intake and derives the one-line description", () => {
  const tmp = makeTempProject();
  try {
    writeFileSync(path.join(tmp, "desc.md"), "# Habit tracker\n\nDaily habits with streaks and reminders.\n");
    const r = runCli(
      ["init", "--non-interactive", "--project-name", "Habits", "--intake", "desc.md"],
      { cwd: tmp },
    );
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.ok(existsSync(path.join(tmp, ".doctrina", "intake.md")));
    // The heading mark is stripped; first non-empty line becomes the description.
    const agents = readFileSync(path.join(tmp, "AGENTS.md"), "utf8");
    assert.match(agents, /Habit tracker/);
    // The bootstrap playbook prints inline — no second command needed.
    assert.match(r.stdout, /Bootstrap playbook/);
    assert.match(r.stdout, /doctrina spec new <capability>/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init scaffolds an AGENTS.md that tells the agent to auto-run the bootstrap", () => {
  const tmp = makeTempProject();
  try {
    const r = runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const agents = readFileSync(path.join(tmp, "AGENTS.md"), "utf8");
    assert.match(agents, /Working from intent/);
    assert.match(agents, /intake\.md.*Status:.*pending|Status:.*pending.*intake\.md/s);
    assert.match(agents, /doctrina intake/);
    assert.match(agents, /doctrina work/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work derives a sequential id, records the prompt as Why, and prints the playbook", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["work", "add login with email and password"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const id = "0001-login-email-password";
    const proposalPath = path.join(tmp, ".doctrina", "changes", id, "proposal.md");
    assert.ok(existsSync(proposalPath), "change folder should be scaffolded");
    const proposal = readFileSync(proposalPath, "utf8");
    assert.match(proposal, /## Why\r?\n\r?\nadd login with email and password/);
    assert.match(r.stdout, /Work playbook — change 0001-login-email-password/);
    // The close is one attested pass (review item 5), with an ADR checkpoint
    // before it and the ops-block syntax shown in the delta step.
    assert.match(r.stdout, /doctrina close 0001-login-email-password/);
    assert.match(r.stdout, /ADR checkpoint/);
    assert.match(r.stdout, /```ops/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work --capability pins the capability and stamps Affects specs", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "auth"], { cwd: tmp });
    const r = runCli(["work", "tighten password rules", "--capability", "auth"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /Capability \(pinned\): auth/);
    const proposal = readFileSync(
      path.join(tmp, ".doctrina", "changes", "0001-tighten-password-rules", "proposal.md"),
      "utf8",
    );
    assert.match(proposal, /\*\*Affects specs:\*\*\s+auth/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work increments the change number across existing changes", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["work", "first task"], { cwd: tmp });
    const r = runCli(["work", "second task"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.ok(existsSync(path.join(tmp, ".doctrina", "changes", "0002-second-task")));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work ranks an existing spec by term overlap as a hint", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    writeFileSync(specPath, readFileSync(specPath, "utf8") + "\nThe system shall handle invoice generation.\n");
    const r = runCli(["work", "fix invoice rounding"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /Likely capabilities/);
    assert.match(r.stdout, /billing\s+score/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work requires a prompt", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["work"], { cwd: tmp });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /requires a prompt/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work suggests resuming an open change on a thin prompt instead of junk (G1)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const opened = runCli(["work", "build the billing engine"], { cwd: tmp });
    assert.equal(opened.status, 0, opened.stderr || opened.stdout);
    const readChanges = () =>
      JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8")).artifacts.changes;
    const openId = readChanges()[0].id;

    // A bare "continue" must NOT fabricate a NNNN-continue change.
    const cont = runCli(["work", "continue"], { cwd: tmp });
    assert.equal(cont.status, 0, cont.stderr || cont.stdout);
    assert.match(cont.stdout, /open change.*detected/);
    assert.match(cont.stdout, new RegExp(`work --resume ${openId}`));
    assert.equal(readChanges().length, 1, "no junk change created");
    assert.ok(!existsSync(path.join(tmp, ".doctrina", "changes", "0002-continue")));

    // --resume reprints the existing change's playbook, creating nothing.
    const resumed = runCli(["work", "--resume", openId], { cwd: tmp });
    assert.equal(resumed.status, 0, resumed.stderr || resumed.stdout);
    assert.match(resumed.stdout, new RegExp(`Resuming change ${openId}`));
    assert.match(resumed.stdout, /Work playbook/);
    assert.equal(readChanges().length, 1);

    // --force opens a new change anyway, even on a thin prompt.
    const forced = runCli(["work", "continue", "--force"], { cwd: tmp });
    assert.equal(forced.status, 0, forced.stderr || forced.stdout);
    assert.equal(readChanges().length, 2);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work --resume errors on an unknown change id", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["work", "--resume", "9999-nope"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no open change "9999-nope"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

const GIT_ENV = ["-c", "user.email=t@example.com", "-c", "user.name=T", "-c", "commit.gpgsign=false"];
const gitIn = (tmp) => (args) => spawnSync("git", [...GIT_ENV, ...args], { cwd: tmp, encoding: "utf8" });

test("work --from-diff backfills from the working tree, ranking by changed files (F8/F10)", () => {
  const tmp = makeTempProject();
  const sh = gitIn(tmp);
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    sh(["init", "-q"]);
    sh(["add", "."]);
    sh(["commit", "-q", "-m", "init"]);
    // Uncommitted code under a capability-named path — the backfill input.
    mkdirSync(path.join(tmp, "src", "billing"), { recursive: true });
    writeFileSync(path.join(tmp, "src", "billing", "charge.js"), "export const charge = () => 1;\n");

    const r = runCli(["work", "--from-diff"], { cwd: tmp }); // no prompt needed
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /Backfill playbook/);
    assert.match(r.stdout, /billing/); // ranked because src/billing/ matches the capability

    const changes = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8")).artifacts.changes;
    assert.equal(changes.length, 1);
    const proposal = readFileSync(path.join(tmp, ".doctrina", "changes", changes[0].id, "proposal.md"), "utf8");
    assert.match(proposal, /Backfilled from working-tree changes/);
    assert.match(proposal, /src\/billing\/charge\.js/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work surfaces the diff-touched capability on a prompt-driven change (F10)", () => {
  const tmp = makeTempProject();
  const sh = gitIn(tmp);
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    sh(["init", "-q"]);
    sh(["add", "."]);
    sh(["commit", "-q", "-m", "init"]);
    mkdirSync(path.join(tmp, "src", "billing"), { recursive: true });
    writeFileSync(path.join(tmp, "src", "billing", "charge.js"), "export const charge = () => 1;\n");

    // A prompt that does not term-match "billing", but the working tree does.
    const r = runCli(["work", "tweak the coupon logic", "--id", "0002-x"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /Also touched by your working tree:.*billing/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work --from-diff errors when the working tree is clean", () => {
  const tmp = makeTempProject();
  const sh = gitIn(tmp);
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    sh(["init", "-q"]);
    sh(["add", "."]);
    sh(["commit", "-q", "-m", "init"]);
    const r = runCli(["work", "--from-diff"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no working-tree changes/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change new --chore opens a spec-less chore and runs the full lifecycle (G9)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const open = runCli(["change", "new", "0001-ci", "bump CI node version", "--chore"], { cwd: tmp });
    assert.equal(open.status, 0, open.stderr || open.stdout);
    assert.match(open.stdout, /Chore opened/);
    const proposal = readFileSync(path.join(tmp, ".doctrina", "changes", "0001-ci", "proposal.md"), "utf8");
    assert.match(proposal, /\*\*Affects specs:\*\* \(none — chore\)/);

    // The full lifecycle still runs: zero-delta apply flips to applied; archive ledgers it.
    planTasks(tmp, "0001-ci");
    assert.equal(runCli(["change", "apply", "0001-ci"], { cwd: tmp }).status, 0);
    completeChange(tmp, "0001-ci");
    assert.equal(runCli(["change", "archive", "0001-ci"], { cwd: tmp }).status, 0);
    const ledger = readFileSync(path.join(tmp, ".doctrina", "changes", "archive", "LEDGER.md"), "utf8");
    assert.match(ledger, /0001-ci/);

    // work --chore prints the chore playbook (no spec-delta step).
    const w = runCli(["work", "tidy the README", "--chore"], { cwd: tmp });
    assert.equal(w.status, 0, w.stderr || w.stdout);
    assert.match(w.stdout, /Chore playbook/);
    assert.ok(!/Write one delta per/.test(w.stdout), "chore playbook omits the spec-delta step");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate warns on a metadata header not in canonical form (G11)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "payments"], { cwd: tmp });
    const specPath = path.join(tmp, ".doctrina", "specs", "payments", "spec.md");
    // Drop the bold markers — the header silently fails to parse.
    writeFileSync(specPath, readFileSync(specPath, "utf8").replace("**Status:** draft", "Status: draft"));
    const r = runCli(["validate", "--fix"], { cwd: tmp }); // --fix avoids the resulting metadata drift error
    assert.match(r.stdout, /metadata header "Status" is not in canonical .* form .*G11/);

    // A canonical spec produces no G11 warning.
    runCli(["spec", "new", "shipping"], { cwd: tmp });
    const clean = runCli(["validate"], { cwd: tmp });
    assert.ok(!/shipping.*G11/.test(clean.stdout), "a canonical header must not warn");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("next surfaces a pending intake before everything else", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["intake", "--text", "build the thing"], { cwd: tmp });
    let r = runCli(["next"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /doctrina intake — a pending intake/);

    // Flip to converted: the intake action disappears.
    const intakePath = path.join(tmp, ".doctrina", "intake.md");
    writeFileSync(intakePath, readFileSync(intakePath, "utf8").replace("**Status:** pending", "**Status:** converted"));
    r = runCli(["next"], { cwd: tmp });
    assert.ok(!/pending intake/.test(r.stdout), "converted intake must not be flagged");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// --- 3.6: framework_version is stamped, flagged, and migrated ---

const PKG_VERSION = JSON.parse(readFileSync(path.resolve(here, "..", "package.json"), "utf8")).version;

test("init stamps the running framework_version into index.json", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.equal(index.framework_version, PKG_VERSION);
    assert.notEqual(index.framework_version, "0.0.0");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate warns when index.json framework_version is behind the CLI", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const indexPath = path.join(tmp, ".doctrina", "index.json");
    const index = JSON.parse(readFileSync(indexPath, "utf8"));
    index.framework_version = "0.0.1";
    writeFileSync(indexPath, JSON.stringify(index, null, 2) + "\n");
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0); // warning only
    assert.match(r.stdout, /framework_version is "0\.0\.1"/);
    assert.match(r.stdout, /index rebuild/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("index rebuild migrates a stale framework_version stamp", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const indexPath = path.join(tmp, ".doctrina", "index.json");
    const index = JSON.parse(readFileSync(indexPath, "utf8"));
    index.framework_version = "0.0.1";
    writeFileSync(indexPath, JSON.stringify(index, null, 2) + "\n");

    const check = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(check.status, 1);
    assert.match(check.stdout, /framework_version: 0\.0\.1 ->/);

    const rebuild = runCli(["index", "rebuild"], { cwd: tmp });
    assert.equal(rebuild.status, 0, rebuild.stderr || rebuild.stdout);
    const after = JSON.parse(readFileSync(indexPath, "utf8"));
    assert.equal(after.framework_version, PKG_VERSION);

    const clean = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(clean.status, 0, clean.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// --- C2: duplicate ADR numbers are a loud error ---

test("validate errors on duplicate ADR numbers (merge collision)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "First take"], { cwd: tmp }); // 0001-first-take.md
    // Simulate a second branch that also allocated 0001 with a different slug.
    writeFileSync(
      path.join(tmp, ".doctrina", "decisions", "0001-colliding-take.md"),
      "# ADR 0001 — Colliding take\n\n- **Status:** accepted\n- **Date:** 2026-06-13\n",
    );
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /ADR number 0001 is claimed by 2 files/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// --- 3.4: decision land — non-mutating "this decision is now real" stamp ---

test("decision land stamps a non-mutating Landed header and indexes it", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Adopt Postgres"], { cwd: tmp }); // 0001
    writeAdrBody(tmp);
    runCli(["decision", "accept", "0001"], { cwd: tmp });
    // AGENTS.md exists at the project root — cite it as the proof.
    const r = runCli(["decision", "land", "0001", "AGENTS.md"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const adr = readFileSync(path.join(tmp, ".doctrina", "decisions", "0001-adopt-postgres.md"), "utf8");
    assert.match(adr, /- \*\*Landed:\*\*\s+\d{4}-\d{2}-\d{2} — `AGENTS\.md`/);
    // The decision itself is untouched — still accepted.
    assert.match(adr, /- \*\*Status:\*\*\s+accepted/);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    const entry = index.artifacts.decisions.find((d) => d.id === "0001");
    // The index mirrors the header (date + cited proof) so it does not drift
    // from what `index rebuild` derives from the file.
    assert.match(entry.landed, /^\d{4}-\d{2}-\d{2} — `AGENTS\.md`$/);
    assert.ok(!/not found on disk/.test(r.stdout), "AGENTS.md exists, so no dangling-proof warning");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("index rebuild stays clean after decision land (no landed drift)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Adopt Postgres"], { cwd: tmp });
    writeAdrBody(tmp);
    runCli(["decision", "accept", "0001"], { cwd: tmp });
    runCli(["decision", "land", "0001", "AGENTS.md"], { cwd: tmp });
    const check = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(check.status, 0, check.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("decision land refuses an ADR that is not accepted", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Still proposed"], { cwd: tmp }); // 0001, proposed
    const r = runCli(["decision", "land", "0001"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /not "accepted"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate stops flagging bare evidence once an accepted ADR has landed", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Adopt Postgres"], { cwd: tmp });
    writeAdrBody(tmp);
    runCli(["decision", "accept", "0001"], { cwd: tmp });
    // Accepted ADR with bare Evidence and bare Landed → validate warns.
    let r = runCli(["validate"], { cwd: tmp });
    assert.match(r.stdout, /accepted ADR cites no implementation evidence/);
    // Landing it against real proof anchors the decision → warning clears.
    runCli(["decision", "land", "0001", "AGENTS.md"], { cwd: tmp });
    r = runCli(["validate"], { cwd: tmp });
    assert.ok(!/accepted ADR cites no implementation evidence/.test(r.stdout), r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// --- P3: search ranks relevant files first ---

test("search ranks heading and repeated matches above a single body mention", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "alpha"], { cwd: tmp });
    runCli(["spec", "new", "bravo"], { cwd: tmp });
    const alphaPath = path.join(tmp, ".doctrina", "specs", "alpha", "spec.md");
    const bravoPath = path.join(tmp, ".doctrina", "specs", "bravo", "spec.md");
    writeFileSync(alphaPath, readFileSync(alphaPath, "utf8") + "\nThe system uses widget once.\n");
    writeFileSync(
      bravoPath,
      readFileSync(bravoPath, "utf8") + "\n## Widget design\n\nwidget and widget and widget.\n",
    );

    const r = runCli(["search", "widget"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const ai = r.stdout.indexOf("specs/alpha/spec.md");
    const bi = r.stdout.indexOf("specs/bravo/spec.md");
    assert.ok(ai >= 0 && bi >= 0, r.stdout);
    assert.ok(bi < ai, "the higher-scoring file (heading + repeats) must rank first\n" + r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// --- ADR 0006: doctrina trace — intent provenance ---

function writeSpec(tmp, cap, { status = "draft", realizes } = {}) {
  const dir = path.join(tmp, ".doctrina", "specs", cap);
  mkdirSync(dir, { recursive: true });
  const lines = [
    `# Spec — ${cap}`,
    "",
    `**Capability:** ${cap}`,
    `**Status:** ${status}`,
    "**Last updated:** 2026-06-19",
    "**Version:** 0.1.0",
  ];
  if (realizes) lines.push(`**Realizes:** ${realizes}`);
  lines.push("", "## Purpose", "", "body", "");
  writeFileSync(path.join(dir, "spec.md"), lines.join("\n"));
}

test("trace nudges (exit 0) when no intent-provenance markers exist", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["trace"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /no intent-provenance markers found/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("trace reports realized / dropped / dangling / untraceable and --strict gates", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // Anchor two intents (any `- [ID]` bullet in product.md is an anchor).
    const productPath = path.join(tmp, ".doctrina", "product.md");
    writeFileSync(
      productPath,
      readFileSync(productPath, "utf8") + "\n- [SC1] first intent\n- [SC2] second intent\n",
    );
    writeSpec(tmp, "alpha", { status: "active", realizes: "SC1" }); // realized
    writeSpec(tmp, "bravo", { status: "active", realizes: "SC9" }); // dangling
    writeSpec(tmp, "charlie", { status: "active" }); // untraceable

    const r = runCli(["trace"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /SC1\s+✓ realized by: alpha/);
    assert.match(r.stdout, /SC2\s+✗ dropped/);
    assert.match(r.stdout, /dangling: spec "bravo" realizes SC9/);
    assert.match(r.stdout, /untraceable specs \(no Realizes:\): charlie/);
    assert.match(r.stdout, /1 of 2 intent anchors realized/);

    // --strict turns any provenance break into a non-zero exit.
    const strict = runCli(["trace", "--strict"], { cwd: tmp });
    assert.equal(strict.status, 1);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("index rebuild captures a spec's Realizes ids", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    writeSpec(tmp, "billing", { status: "active", realizes: "SC1, SC3" });
    const r = runCli(["index", "rebuild"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    const entry = index.artifacts.specs.find((s) => s.id === "billing");
    assert.deepEqual(entry.realizes, ["SC1", "SC3"]);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// --- Clarification gate (review Topic A): intake + work flag thin input ---

test("work flags a thin prompt (advisory, still scaffolds)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["work", "fix it"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout); // advisory, non-blocking
    assert.match(r.stdout, /thin prompt — clarify/);
    // The change is still scaffolded — the gate surfaces the gap, it doesn't block.
    assert.ok(existsSync(path.join(tmp, ".doctrina", "changes")));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("work stays quiet on a detailed prompt", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(
      ["work", "add rate limiting of 100 requests per minute returning HTTP 429"],
      { cwd: tmp },
    );
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.ok(!/thin prompt/.test(r.stdout), r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("intake flags a thin description and stays quiet on a detailed one", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const thin = runCli(["intake", "--text", "build the thing"], { cwd: tmp });
    assert.equal(thin.status, 0, thin.stderr || thin.stdout);
    assert.match(thin.stdout, /thin intake — clarify/);

    const detailed = runCli(
      [
        "intake",
        "--force",
        "--text",
        "A CLI that ingests a project description, converts it into a product brief and EARS " +
          "capability specs, validates artifact consistency, and tracks decisions as immutable ADRs.",
      ],
      { cwd: tmp },
    );
    assert.equal(detailed.status, 0, detailed.stderr || detailed.stdout);
    assert.ok(!/thin intake/.test(detailed.stdout), detailed.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// --- ADR 0011: pull passive features into the default flow ---

test("spec new scaffolds a Realizes header (provenance is opt-out)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["spec", "new", "billing"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const body = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    assert.match(body, /^\*\*Realizes:\*\*/m);
    // The scaffold's placeholder carries no anchor ids, so a fresh spec does
    // not falsely claim provenance and validate stays clean (no drift).
    const v = runCli(["validate"], { cwd: tmp });
    assert.equal(v.status, 0, v.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate warns on an active spec with no Realizes header (provenance nudge)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const specPath = path.join(tmp, ".doctrina", "specs", "billing", "spec.md");
    // An active capability spec on the implementation axis but with no
    // Realizes header — the untraced-promise case the nudge targets.
    writeFileSync(
      specPath,
      // Active is the point of this case, so it carries a criterion: the spec
      // must fail for the missing Realizes header alone, not for the empty
      // acceptance section change 0091 now catches.
      "# Spec — billing\n\n**Capability:** billing\n**Status:** active\n**Implementation:** implemented\n**Version:** 0.1.0\n\n## Purpose\n\nBill customers.\n\n## Acceptance criteria\n\n1. [unverified] A customer is billed once per cycle — verified by `src/billing.js`.\n",
    );
    runCli(["index", "rebuild"], { cwd: tmp }); // sync index so drift does not mask the warning
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout); // advisory: warning, not error
    assert.match(r.stdout, /no Realizes: header/);

    // An n/a value silences it (escape hatch for an internal capability).
    writeFileSync(
      specPath,
      "# Spec — billing\n\n**Capability:** billing\n**Status:** active\n**Implementation:** implemented\n**Realizes:** n/a — internal\n**Version:** 0.1.0\n\n## Purpose\n\nBill customers.\n",
    );
    runCli(["index", "rebuild"], { cwd: tmp });
    const r2 = runCli(["validate"], { cwd: tmp });
    assert.ok(!/no Realizes: header/.test(r2.stdout), r2.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("next suggests decision land for an accepted ADR with nothing proving it", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["decision", "new", "Adopt Postgres"], { cwd: tmp });
    writeAdrBody(tmp);
    runCli(["decision", "accept", "0001"], { cwd: tmp });
    const r = runCli(["next"], { cwd: tmp });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /decision land 0001/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("next nudges skill capture when none exist and a past fix was archived", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // Hand-create a fix-shaped archived change (the change-0003 case from §5).
    const arch = path.join(tmp, ".doctrina", "changes", "archive", "2026-06-01-0003-fix-llm-parsing");
    mkdirSync(arch, { recursive: true });
    writeFileSync(path.join(arch, "proposal.md"), "# Change 0003 — fix llm parsing\n\n- **Status:** applied\n");
    const r = runCli(["next"], { cwd: tmp });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /doctrina skill new/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("next does not nudge skill capture once a skill exists", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const arch = path.join(tmp, ".doctrina", "changes", "archive", "2026-06-01-0003-fix-llm-parsing");
    mkdirSync(arch, { recursive: true });
    writeFileSync(path.join(arch, "proposal.md"), "# Change 0003 — fix llm parsing\n\n- **Status:** applied\n");
    runCli(["skill", "new", "parse-llm-output"], { cwd: tmp });
    const r = runCli(["next"], { cwd: tmp });
    assert.equal(r.status, 0);
    assert.ok(!/doctrina skill new/.test(r.stdout), r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("hooks install writes a self-healing hook that runs validate --fix", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // A real repository: the hooks directory is asked of git (change 0250) —
    // a folder named `.git` is not one, and in a worktree `.git` is a file.
    spawnSync("git", ["init", "-q"], { cwd: tmp });
    const r = runCli(["hooks", "install"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const body = readFileSync(path.join(tmp, ".git", "hooks", "pre-commit"), "utf8");
    assert.match(body, /doctrina validate --fix/);
    assert.match(body, /git add \.doctrina\/index\.json/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("the AGENTS.md template leads context-reading with doctrina context", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const agents = readFileSync(path.join(tmp, "AGENTS.md"), "utf8");
    assert.match(agents, /doctrina context <cap> --for "<task>" --concat/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("the AGENTS.md template carries the agent command surface, under the cap", () => {
  const tmp = makeTempProject();
  try {
    // The full profile: the hub names every command (change 0251 made the
    // session loop the default for a new project; `--surface full` is this).
    runCli(["init", "--non-interactive", "--project-name", "Acme", "--surface", "full"], { cwd: tmp });
    const agents = readFileSync(path.join(tmp, "AGENTS.md"), "utf8");
    assert.match(agents, /Doctrina command surface/);
    // A spread across the surface so an agent self-serves any task, not just `work`.
    for (const cmd of ["doctrina next", "doctrina spec new", "doctrina verify", "doctrina trace"]) {
      assert.ok(agents.includes(cmd), `expected AGENTS.md to name "${cmd}"`);
    }
    // Stays within the always-loaded budget (validate's 150-line soft cap).
    assert.ok(agents.split("\n").length <= 150, `AGENTS.md is ${agents.split("\n").length} lines`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// --- ADR 0012: passive-user command set ---

test("status prints a read-only health dashboard and exits 0", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["status"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /Doctrina status/);
    assert.match(r.stdout, /coverage/);
    assert.match(r.stdout, /decisions/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("close needs an id, and drives a zero-delta change through to archived", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const noId = runCli(["close"], { cwd: tmp });
    assert.equal(noId.status, 2);
    assert.match(noId.stderr, /requires a change <id>/);

    runCli(["change", "new", "0001-tidy", "tidy things"], { cwd: tmp });
    completeChange(tmp, "0001-tidy");
    const r = runCli(["close", "0001-tidy"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /closed/);
    // The change folder moved into the archive.
    const archive = path.join(tmp, ".doctrina", "changes", "archive");
    const names = existsSync(archive) ? readdirSync(archive) : [];
    assert.ok(names.some((n) => n.endsWith("0001-tidy")), `archive has: ${names.join(", ")}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("review reports nothing to do when there are no changes (no git)", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["review"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /Review/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("why prints a capability's provenance chain", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const r = runCli(["why", "billing"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /Why "billing"/);
    assert.match(r.stdout, /Product intent/);
    assert.match(r.stdout, /Decisions/);
    // Unknown capability is a clear error.
    const bad = runCli(["why", "nope"], { cwd: tmp });
    assert.equal(bad.status, 2);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("watch --once runs a single validate --fix + next pass and exits 0", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    const r = runCli(["watch", "--once"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("skill suggest surfaces fix-shaped lessons and --write scaffolds them", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    // No archive yet → nothing to suggest.
    const empty = runCli(["skill", "suggest"], { cwd: tmp });
    assert.equal(empty.status, 0);
    assert.match(empty.stdout, /no uncaptured fix-shaped lessons/);

    // A fix-shaped archived change is a candidate.
    const arch = path.join(tmp, ".doctrina", "changes", "archive", "2026-06-01-0003-fix-parsing");
    mkdirSync(arch, { recursive: true });
    writeFileSync(path.join(arch, "proposal.md"), "# Change 0003 — fix parsing\n\n## Why\n\nThe LLM emits code fences.\n");
    const listed = runCli(["skill", "suggest"], { cwd: tmp });
    assert.equal(listed.status, 0);
    assert.match(listed.stdout, /0003-fix-parsing/);

    const written = runCli(["skill", "suggest", "--write"], { cwd: tmp });
    assert.equal(written.status, 0, written.stderr || written.stdout);
    // The candidate keeps the change id it came from; the FILENAME drops the
    // numeric prefix, because the skills spec requires a slug matching
    // `[a-z][a-z0-9-]*` and the digits identify the change, not the lesson.
    assert.ok(existsSync(path.join(tmp, ".doctrina", "skills", "fix-parsing.md")),
      `expected .doctrina/skills/fix-parsing.md; got ${readdirSync(path.join(tmp, ".doctrina", "skills")).join(", ")}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("skill suggest surfaces a fix-shaped git commit, ignoring feat/refactor (ADR 0013)", () => {
  const tmp = makeTempProject();
  const gitEnv = ["-c", "user.email=t@example.com", "-c", "user.name=T", "-c", "commit.gpgsign=false"];
  const sh = (args) => spawnSync("git", [...gitEnv, ...args], { cwd: tmp, encoding: "utf8" });
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    sh(["init", "-q"]);
    sh(["commit", "-q", "--allow-empty", "-m", "init v0.1"]);
    sh(["commit", "-q", "--allow-empty", "-m", "fix: tolerate trailing comma in JSON parser"]);
    sh(["commit", "-q", "--allow-empty", "-m", "feat: add dark mode"]);
    sh(["commit", "-q", "--allow-empty", "-m", "refactor: rename helpers"]);

    const r = runCli(["skill", "suggest"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    // The fix commit is a candidate, shown with commit provenance…
    assert.match(r.stdout, /tolerate-trailing-comma-in-json-parser/);
    assert.match(r.stdout, /from commit [0-9a-f]{7,}/);
    // …but feat:/refactor: subjects are not.
    assert.doesNotMatch(r.stdout, /dark-mode/);
    assert.doesNotMatch(r.stdout, /rename-helpers/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("skill suggest --write scaffolds a git-sourced candidate with commit provenance (ADR 0013)", () => {
  const tmp = makeTempProject();
  const gitEnv = ["-c", "user.email=t@example.com", "-c", "user.name=T", "-c", "commit.gpgsign=false"];
  const sh = (args) => spawnSync("git", [...gitEnv, ...args], { cwd: tmp, encoding: "utf8" });
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    sh(["init", "-q"]);
    sh(["commit", "-q", "--allow-empty", "-m", "fix: tolerate trailing comma in JSON parser"]);

    const written = runCli(["skill", "suggest", "--write"], { cwd: tmp });
    assert.equal(written.status, 0, written.stderr || written.stdout);
    const skillPath = path.join(tmp, ".doctrina", "skills", "tolerate-trailing-comma-in-json-parser.md");
    assert.ok(existsSync(skillPath));
    assert.match(readFileSync(skillPath, "utf8"), /Candidate from commit [0-9a-f]{7,}/);
    const index = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    assert.ok(index.artifacts.skills?.find((s) => s.id === "tolerate-trailing-comma-in-json-parser"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("skill suggest dedups a git commit whose skill is already captured (ADR 0013)", () => {
  const tmp = makeTempProject();
  const gitEnv = ["-c", "user.email=t@example.com", "-c", "user.name=T", "-c", "commit.gpgsign=false"];
  const sh = (args) => spawnSync("git", [...gitEnv, ...args], { cwd: tmp, encoding: "utf8" });
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    sh(["init", "-q"]);
    sh(["commit", "-q", "--allow-empty", "-m", "fix: tolerate trailing comma in JSON parser"]);
    // Capture the lesson first; the matching commit must no longer be surfaced.
    runCli(["skill", "new", "tolerate-trailing-comma-in-json-parser"], { cwd: tmp });

    const r = runCli(["skill", "suggest"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /no uncaptured fix-shaped lessons/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("verify manual check is a non-blocking qualitative gate until signed off", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme"], { cwd: tmp });
    spawnSync("git", ["init", "-q", "."], { cwd: tmp });
    mkdirSync(path.join(tmp, "src"), { recursive: true });
    writeFileSync(path.join(tmp, "src", "copy.js"), "the error copy\n");
    // Since change 0039 a signature is held to something: the check declares
    // the paths it covers, and `verify` records the commit it was signed at.
    // A check that declares none can still be signed, but is reported as
    // unverifiable rather than passing — see test/signoff.test.js.
    const cfg = { checks: [{ name: "quality", type: "manual", rubric: "is it good?", paths: ["src/copy.js"] }] };
    writeFileSync(path.join(tmp, ".doctrina", "verify.json"), JSON.stringify(cfg, null, 2));
    spawnSync("git", ["add", "-A"], { cwd: tmp });
    spawnSync("git", ["-c", "user.email=a@b", "-c", "user.name=t", "commit", "-qm", "init"], { cwd: tmp });

    // Pending is non-blocking by default…
    const pending = runCli(["verify"], { cwd: tmp });
    assert.equal(pending.status, 0, pending.stdout);
    assert.match(pending.stdout, /pending/);

    // …but fails under --strict.
    const strict = runCli(["verify", "--strict"], { cwd: tmp });
    assert.equal(strict.status, 1);

    // Sign off, and it passes (even under --strict).
    const signoff = runCli(["verify", "--signoff", "quality=reads well"], { cwd: tmp });
    assert.equal(signoff.status, 0, signoff.stderr || signoff.stdout);
    assert.ok(existsSync(path.join(tmp, ".doctrina", "verify.signoffs.json")));
    const after = runCli(["verify", "--strict"], { cwd: tmp });
    assert.equal(after.status, 0, after.stdout);
    assert.match(after.stdout, /signed off/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// v0.11 feature set: prime / handoff / show / why-anchor / context budgets /
// doctor / report / completion / --json surfaces.

function initedProject() {
  const tmp = makeTempProject();
  runCli(["init", "--non-interactive", "--project-name", "Acme", "--project-description", "x"], { cwd: tmp });
  return tmp;
}

test("prime prints gates, standing rules, open work, and next steps in one read", () => {
  const tmp = initedProject();
  try {
    runCli(["decision", "new", "Use Postgres"], { cwd: tmp });
    writeAdrBody(tmp);
    runCli(["decision", "accept", "0001"], { cwd: tmp });
    const r = runCli(["prime"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Gates/);
    assert.match(r.stdout, /Rules/);
    assert.match(r.stdout, /Use Postgres/);
    assert.match(r.stdout, /Next/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("handoff names each open change, its unchecked tasks, and the resume command", () => {
  const tmp = initedProject();
  try {
    runCli(["change", "new", "0001-add-x", "Add X"], { cwd: tmp });
    const r = runCli(["handoff"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /# Doctrina handoff/);
    assert.match(r.stdout, /0001-add-x/);
    assert.match(r.stdout, /- \[ \]/, "unchecked tasks must be listed");
    assert.match(r.stdout, /doctrina work --resume 0001-add-x/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

const SHOW_SPEC = `# Spec — Billing

**Capability:** billing
**Status:** active
**Implementation:** implemented
**Realizes:** SC1
**Last updated:** 2026-07-02
**Version:** 0.1.0

## Purpose

Money in, receipts out.

## Requirements (EARS)

### Ubiquitous

- The system shall charge the card.

### Event-driven

- When a charge succeeds, the system shall issue a receipt
  within one minute.

## Acceptance criteria

1. [verified] Charges clear — proven by \`src/pay.js\`.
`;

test("show resolves R-refs, C-refs, ADR numbers, and spec headers", () => {
  const tmp = initedProject();
  try {
    runCli(["spec", "new", "billing"], { cwd: tmp });
    writeFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), SHOW_SPEC);
    mkdirSync(path.join(tmp, "src"), { recursive: true });
    writeFileSync(path.join(tmp, "src", "pay.js"), "// proof\n");
    runCli(["decision", "new", "Use Stripe"], { cwd: tmp });

    const r2 = runCli(["show", "billing-R2"], { cwd: tmp });
    assert.equal(r2.status, 0, r2.stderr);
    assert.match(r2.stdout, /Event-driven/);
    assert.match(r2.stdout, /issue a receipt/);

    const c1 = runCli(["show", "billing-C1"], { cwd: tmp });
    assert.equal(c1.status, 0, c1.stderr);
    assert.match(c1.stdout, /Charges clear/);
    assert.match(c1.stdout, /evidence: src\/pay\.js/);

    const head = runCli(["show", "billing"], { cwd: tmp });
    assert.equal(head.status, 0, head.stderr);
    assert.match(head.stdout, /Money in, receipts out/);
    assert.doesNotMatch(head.stdout, /issue a receipt/, "header view must stop before the requirements");

    const adr = runCli(["show", "0001"], { cwd: tmp });
    assert.equal(adr.status, 0, adr.stderr);
    assert.match(adr.stdout, /Use Stripe/);

    const missing = runCli(["show", "billing-R9"], { cwd: tmp });
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /no requirement R9/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("why with an intent anchor walks the chain in reverse", () => {
  const tmp = initedProject();
  try {
    writeFileSync(
      path.join(tmp, ".doctrina", "product.md"),
      "# Acme — Product\n\n## Success criteria\n\n- [SC1] Money is collected reliably.\n",
    );
    runCli(["spec", "new", "billing"], { cwd: tmp });
    writeFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), SHOW_SPEC);
    const r = runCli(["why", "SC1"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Money is collected reliably/);
    assert.match(r.stdout, /Realized by/);
    assert.match(r.stdout, /billing/);

    const unknown = runCli(["why", "ZZ9"], { cwd: tmp });
    assert.equal(unknown.status, 1);
    assert.match(unknown.stderr, /no anchor \[ZZ9\]/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("context reports token estimates and --budget gates the pack", () => {
  const tmp = initedProject();
  try {
    const list = runCli(["context"], { cwd: tmp });
    assert.equal(list.status, 0, list.stderr);
    assert.match(list.stdout, /tok/);
    assert.match(list.stdout, /tokens total/);

    const over = runCli(["context", "--budget", "1"], { cwd: tmp });
    assert.equal(over.status, 1, "a pack over budget must exit 1");
    assert.match(over.stdout, /over budget/);

    const under = runCli(["context", "--budget", "999999"], { cwd: tmp });
    assert.equal(under.status, 0, under.stdout);
    assert.match(under.stdout, /within budget/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("context --diff fails loudly outside a git repository", () => {
  const tmp = initedProject();
  try {
    const r = runCli(["context", "--diff", "HEAD"], { cwd: tmp });
    assert.equal(r.status, 1);
    // The message names the condition instead of leaking git plumbing:
    // context CANNOT honour a --diff request without history, so unlike
    // metrics it still fails — it just explains why (C8).
    assert.match(r.stderr, /cannot diff against "HEAD"/);
    assert.match(r.stderr, /not a git repository/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("doctor aggregates the checks and points at remediations", () => {
  const tmp = initedProject();
  try {
    const r = runCli(["doctor"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /validate/);
    assert.match(r.stdout, /index/);
    assert.match(r.stdout, /verify --init/, "an unconfigured verify must point at --init");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("report prints a Markdown digest and degrades without git", () => {
  const tmp = initedProject();
  try {
    const r = runCli(["report", "--since", "14"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /# Doctrina report/);
    assert.match(r.stdout, /archived in period: none/);
    assert.match(r.stdout, /no git history available/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("completion emits a script per shell, generated from the catalog", () => {
  const bash = runCli(["completion", "bash"]);
  assert.equal(bash.status, 0, bash.stderr);
  assert.match(bash.stdout, /complete -F _doctrina doctrina/);
  assert.match(bash.stdout, /\bprime\b/, "new commands must appear in completions");

  const zsh = runCli(["completion", "zsh"]);
  assert.equal(zsh.status, 0);
  assert.match(zsh.stdout, /#compdef doctrina/);

  const pwsh = runCli(["completion", "pwsh"]);
  assert.equal(pwsh.status, 0);
  assert.match(pwsh.stdout, /Register-ArgumentCompleter/);

  const bogus = runCli(["completion", "fish"]);
  assert.equal(bogus.status, 2);
});

// ---------------------------------------------------------------------------
// Adapter contract, table-driven from the templates spec: `init --agent <x>`
// must install exactly the documented files for that agent (and nothing for
// the AGENTS.md-native five), every installed file must respect the 30-line
// pointer cap, and every pointer must RESOLVE to the root AGENTS.md — the
// "one source, N mouths" invariant the whole adapter design rests on.

const SLASH_COMMANDS = ["work", "next", "context", "status", "why"];
const ADAPTER_FILES = {
  claude: ["CLAUDE.md", ...SLASH_COMMANDS.map((cmd) => `.claude/commands/doctrina-${cmd}.md`)],
  codex: [],
  // Cursor's slash commands became skills (change 0238).
  cursor: [".cursor/rules/00-doctrina.mdc", ...SLASH_COMMANDS.map((cmd) => `.cursor/skills/doctrina-${cmd}/SKILL.md`)],
  copilot: [".github/copilot-instructions.md"],
  gemini: ["GEMINI.md"],
  aider: ["CONVENTIONS.md"],
  windsurf: [".windsurfrules"],
  continue: [".continue/rules/00-doctrina.md"],
  amp: [],
  devin: [],
  factory: [],
  jules: [],
  kiro: [],
};
const POINTER_FILES = new Set([
  "CLAUDE.md", ".cursor/rules/00-doctrina.mdc", ".github/copilot-instructions.md",
  "GEMINI.md", "CONVENTIONS.md", ".windsurfrules", ".continue/rules/00-doctrina.md",
]);

test("init --agent installs exactly the documented files per agent, all pointing at AGENTS.md", () => {
  const allFiles = Object.values(ADAPTER_FILES).flat();
  for (const [agent, files] of Object.entries(ADAPTER_FILES)) {
    const tmp = makeTempProject();
    try {
      const r = runCli(
        ["init", "--non-interactive", "--project-name", "Acme", "--project-description", "x", "--agent", agent],
        { cwd: tmp },
      );
      assert.equal(r.status, 0, `--agent ${agent}: ${r.stderr || r.stdout}`);

      for (const rel of files) {
        const full = path.join(tmp, rel);
        assert.ok(existsSync(full), `--agent ${agent} must install ${rel}`);
        const text = readFileSync(full, "utf8");
        const lines = text.split(/\r?\n/).length;
        assert.ok(lines <= 30, `--agent ${agent}: ${rel} is ${lines} lines (>30 pointer cap)`);
        // The pointer must resolve to the root AGENTS.md from where it sits
        // (root files say "AGENTS.md"; nested ones climb with "../").
        if (POINTER_FILES.has(rel)) {
          const m = text.match(/(?:@|`)((?:\.\.\/)*AGENTS\.md)`?/);
          assert.ok(m, `--agent ${agent}: ${rel} does not reference AGENTS.md`);
          const resolved = path.resolve(path.dirname(full), m[1]);
          assert.equal(resolved, path.join(tmp, "AGENTS.md"), `--agent ${agent}: ${rel} points at ${m[1]}, which does not resolve to the root AGENTS.md`);
        }
      }
      // Nothing that belongs to OTHER agents may leak in.
      for (const rel of allFiles) {
        if (files.includes(rel)) continue;
        assert.ok(!existsSync(path.join(tmp, rel)), `--agent ${agent} must not install ${rel}`);
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
});

test("init --agent all installs the union of every adapter", () => {
  const tmp = makeTempProject();
  try {
    const r = runCli(
      ["init", "--non-interactive", "--project-name", "Acme", "--project-description", "x", "--agent", "all"],
      { cwd: tmp },
    );
    assert.equal(r.status, 0, r.stderr || r.stdout);
    for (const rel of Object.values(ADAPTER_FILES).flat()) {
      assert.ok(existsSync(path.join(tmp, rel)), `--agent all must install ${rel}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("status, next, validate, coverage, and trace speak JSON under --json", () => {
  const tmp = initedProject();
  try {
    const status = JSON.parse(runCli(["status", "--json"], { cwd: tmp }).stdout);
    assert.ok(typeof status.indexState === "string" && status.coverage && "pct" in status.coverage);

    const next = JSON.parse(runCli(["next", "--json"], { cwd: tmp }).stdout);
    assert.ok(Array.isArray(next.actions));

    const validate = JSON.parse(runCli(["validate", "--json"], { cwd: tmp }).stdout);
    assert.equal(validate.ok, true);
    assert.ok(Array.isArray(validate.errors) && Array.isArray(validate.warnings));

    const coverage = JSON.parse(runCli(["coverage", "--json"], { cwd: tmp }).stdout);
    assert.ok(coverage.summary && "pct" in coverage.summary);

    const trace = JSON.parse(runCli(["trace", "--json"], { cwd: tmp }).stdout);
    assert.ok(trace.summary && "anchors" in trace.summary);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// --- ADR 0014: field-review follow-ups ---

test("work truncates long slugs at a word boundary and honours --title", () => {
  const tmp = initedProject();
  try {
    const long = "implement the incredibly long capability description that would previously truncate mid word somewhere";
    const r = runCli(["work", long], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const dirs = readdirSync(path.join(tmp, ".doctrina", "changes")).filter((d) => d.startsWith("0001-"));
    assert.equal(dirs.length, 1);
    // Every token in the slug is a complete word from the prompt.
    const slug = dirs[0].replace(/^0001-/, "");
    for (const tok of slug.split("-")) {
      assert.ok(long.split(/\s+/).includes(tok), `slug token "${tok}" is a truncated word in "${slug}"`);
    }

    const t = runCli(["work", "full prompt with lots of detail that goes to Why", "--title", "short title", "--id", "0002-short-title"], { cwd: tmp });
    assert.equal(t.status, 0, t.stderr || t.stdout);
    const proposal = readFileSync(path.join(tmp, ".doctrina", "changes", "0002-short-title", "proposal.md"), "utf8");
    assert.match(proposal, /^# Change 0002-short-title — short title/m);
    assert.match(proposal, /## Why\r?\n\r?\nfull prompt with lots of detail/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change apply replaces an untouched spec-new scaffold on ADDED, refuses real content", () => {
  const tmp = initedProject();
  try {
    runCli(["spec", "new", "billing"], { cwd: tmp });
    runCli(["change", "new", "0001-add-billing", "add billing"], { cwd: tmp });
    const deltaDir = path.join(tmp, ".doctrina", "changes", "0001-add-billing", "specs", "billing");
    mkdirSync(deltaDir, { recursive: true });
    const body = "# Spec — billing\n\n**Capability:** billing\n**Status:** active\n**Implementation:** implemented\n**Realizes:** n/a — internal\n**Version:** 0.1.0\n\n## Purpose\n\nBill people.\n\n## Acceptance criteria\n\n1. [unverified] bills monthly — verified by `test/billing.test.js`.\n";
    writeFileSync(path.join(deltaDir, "delta.md"),
      `# Spec Delta — capability: billing\n\n**Operation:** ADDED\n**Target spec on apply:** \`.doctrina/specs/billing/spec.md\`\n\n---\n\n${body}`);
    planTasks(tmp, "0001-add-billing");
    const r = runCli(["change", "apply", "0001-add-billing"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /replaced the untouched spec-new scaffold/);
    assert.match(readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8"), /Bill people/);

    // Now the spec has real content: a second ADDED refuses.
    runCli(["change", "new", "0002-again", "again"], { cwd: tmp });
    const deltaDir2 = path.join(tmp, ".doctrina", "changes", "0002-again", "specs", "billing");
    mkdirSync(deltaDir2, { recursive: true });
    writeFileSync(path.join(deltaDir2, "delta.md"),
      `# Spec Delta — capability: billing\n\n**Operation:** ADDED\n**Target spec on apply:** \`.doctrina/specs/billing/spec.md\`\n\n---\n\nother\n`);
    planTasks(tmp, "0002-again");
    const r2 = runCli(["change", "apply", "0002-again"], { cwd: tmp });
    assert.equal(r2.status, 1);
    assert.match(r2.stderr, /real content/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change new scaffolds design.md only under --design; archive stamps a proposed proposal applied", () => {
  const tmp = initedProject();
  try {
    runCli(["change", "new", "0001-a", "no design"], { cwd: tmp });
    assert.ok(!existsSync(path.join(tmp, ".doctrina", "changes", "0001-a", "design.md")));
    runCli(["change", "new", "0002-b", "with design", "--design"], { cwd: tmp });
    assert.ok(existsSync(path.join(tmp, ".doctrina", "changes", "0002-b", "design.md")));

    // Archive 0001-a while still "proposed" (no apply): the file gets stamped.
    completeChange(tmp, "0001-a");
    const r = runCli(["change", "archive", "0001-a"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const archived = readdirSync(path.join(tmp, ".doctrina", "changes", "archive")).find((n) => n.endsWith("0001-a"));
    const proposal = readFileSync(path.join(tmp, ".doctrina", "changes", "archive", archived, "proposal.md"), "utf8");
    assert.match(proposal, /\*\*Status:\*\* applied/);
    assert.match(proposal, /\*\*Applied:\*\*/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("coverage reports declared deferrals as deferred and --only scopes the gate", () => {
  const tmp = initedProject();
  try {
    // A deferred spec with an unproven criterion...
    runCli(["spec", "new", "deferred-cap"], { cwd: tmp });
    writeFileSync(path.join(tmp, ".doctrina", "specs", "deferred-cap", "spec.md"),
      "# Spec — deferred-cap\n\n**Capability:** deferred-cap\n**Status:** active\n**Implementation:** planned — gated on the corporate migration\n**Realizes:** n/a — internal\n**Version:** 0.1.0\n\n## Acceptance criteria\n\n1. [unverified] works — verified by `test/does-not-exist.test.js`.\n");
    // ...and a healthy spec whose criterion cites this very test file.
    runCli(["spec", "new", "healthy"], { cwd: tmp });
    writeFileSync(path.join(tmp, ".doctrina", "specs", "healthy", "spec.md"),
      "# Spec — healthy\n\n**Capability:** healthy\n**Status:** active\n**Implementation:** implemented\n**Realizes:** n/a — internal\n**Version:** 0.1.0\n\n## Acceptance criteria\n\n1. [inspected] indexes — verified by `.doctrina/index.json`.\n");
    runCli(["index", "rebuild"], { cwd: tmp });

    // Whole-tree strict: the deferral is visible but does NOT fail the gate.
    const all = runCli(["coverage", "--strict"], { cwd: tmp });
    assert.equal(all.status, 0, all.stdout);
    assert.match(all.stdout, /deferred/);

    // Scoped to the healthy capability: clean.
    const only = runCli(["coverage", "--strict", "--only", "healthy"], { cwd: tmp });
    assert.equal(only.status, 0, only.stdout);
    assert.ok(!/deferred-cap/.test(only.stdout), only.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("clarify speaks Portuguese: PT lexicon, no EN false positives, clarify:ok suppression", () => {
  const tmp = initedProject();
  try {
    writeFileSync(path.join(tmp, ".doctrina", "config.json"), JSON.stringify({ language: "pt-BR" }, null, 2));
    const p = path.join(tmp, "doc.md");
    writeFileSync(p, [
      "# Documento",
      "",
      "O evento some da lista quando TODO o pensamento é processado.", // EN false positives: none in PT mode
      "Talvez o sistema aceite vários formatos.",                      // PT smells: talvez + vários
      "Provavelmente quebra aqui. <!-- clarify:ok -->",                // suppressed line
      "",
    ].join("\n"));
    const r = runCli(["clarify", "doc.md"], { cwd: tmp });
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /talvez/i);
    assert.ok(!/["“]?some["”]?/i.test(r.stdout.replace(/some smells|no smells/i, "")), r.stdout);
    assert.ok(!/TODO/.test(r.stdout), r.stdout);
    assert.ok(!/Provavelmente quebra/.test(r.stdout), r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("intent add allocates the next anchor and intent list shows it", () => {
  const tmp = initedProject();
  try {
    // initedProject's product.md may have no anchors: first add starts at SC1.
    const r1 = runCli(["intent", "add", "First measurable outcome"], { cwd: tmp });
    assert.equal(r1.status, 0, r1.stderr || r1.stdout);
    const r2 = runCli(["intent", "add", "Second outcome"], { cwd: tmp });
    assert.equal(r2.status, 0);
    const product = readFileSync(path.join(tmp, ".doctrina", "product.md"), "utf8");
    assert.match(product, /- \[SC1\] First measurable outcome/);
    assert.match(product, /- \[SC2\] Second outcome/);
    const list = runCli(["intent", "list"], { cwd: tmp });
    assert.match(list.stdout, /SC1/);
    assert.match(list.stdout, /SC2/);
    // Pinned duplicate refuses.
    const dup = runCli(["intent", "add", "SC1: duplicate"], { cwd: tmp });
    assert.equal(dup.status, 1);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("Depends on: feeds why, context, and review", () => {
  const tmp = initedProject();
  try {
    runCli(["spec", "new", "reporting"], { cwd: tmp });
    runCli(["spec", "new", "risk-map"], { cwd: tmp });
    const riskPath = path.join(tmp, ".doctrina", "specs", "risk-map", "spec.md");
    writeFileSync(riskPath,
      "# Spec — risk-map\n\n**Capability:** risk-map\n**Status:** active\n**Implementation:** implemented\n**Realizes:** n/a — internal\n**Depends on:** reporting\n**Version:** 0.1.0\n\n## Purpose\n\nRank risk.\n\n## Acceptance criteria\n\n1. [inspected] ranks — verified by `.doctrina/index.json`.\n");
    runCli(["index", "rebuild"], { cwd: tmp });

    const why = runCli(["why", "risk-map"], { cwd: tmp });
    assert.match(why.stdout, /depends on:.*reporting/);
    const whyRev = runCli(["why", "reporting"], { cwd: tmp });
    assert.match(whyRev.stdout, /depended on by:.*risk-map/);

    const ctx = runCli(["context", "risk-map"], { cwd: tmp });
    assert.match(ctx.stdout, /dependency of risk-map/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate enforces .doctrina/rules.json forbid rules as errors", () => {
  const tmp = initedProject();
  try {
    mkdirSync(path.join(tmp, "src"), { recursive: true });
    writeFileSync(path.join(tmp, "src", "app.js"), "// mentions AcmeCorp here\n");
    writeFileSync(path.join(tmp, ".doctrina", "rules.json"), JSON.stringify({
      rules: [{ id: "white-label", forbid: "\\bAcmeCorp\\b", paths: ["src/**"], message: "use a generic placeholder" }],
    }, null, 2));
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /rule "white-label": src\/app\.js:1/);
    assert.match(r.stdout, /generic placeholder/);
    // Out-of-scope file does not trip the rule.
    rmSync(path.join(tmp, "src", "app.js"));
    writeFileSync(path.join(tmp, "notes.md"), "AcmeCorp\n");
    const ok = runCli(["validate"], { cwd: tmp });
    assert.equal(ok.status, 0, ok.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("coverage --run executes cited evidence through the declared evidence_runner", () => {
  const tmp = initedProject();
  try {
    mkdirSync(path.join(tmp, "test"), { recursive: true });
    writeFileSync(path.join(tmp, "test", "ok.test.js"), "process.exit(0);\n");
    runCli(["spec", "new", "runner"], { cwd: tmp });
    writeFileSync(path.join(tmp, ".doctrina", "specs", "runner", "spec.md"),
      "# Spec — runner\n\n**Capability:** runner\n**Status:** active\n**Implementation:** implemented\n**Realizes:** n/a — internal\n**Version:** 0.1.0\n\n## Acceptance criteria\n\n1. [verified] runs — verified by `test/ok.test.js`.\n");
    runCli(["index", "rebuild"], { cwd: tmp });

    // No runner declared → clear error.
    const none = runCli(["coverage", "--run"], { cwd: tmp });
    assert.equal(none.status, 1);
    assert.match(none.stderr, /evidence_runner/);

    writeFileSync(path.join(tmp, ".doctrina", "verify.json"), JSON.stringify({
      checks: [{ name: "noop", run: "node -e 0" }],
      evidence_runner: "node {file}",
    }, null, 2));
    const r = runCli(["coverage", "--run"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /1\/1 evidence runs passed/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("spec set --version sets the header and echoes the SPEC version", () => {
  const tmp = initedProject();
  try {
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const r = runCli(["spec", "set", "billing", "--version", "0.10.0"], { cwd: tmp });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.match(r.stdout, /spec version 0\.10\.0/);
    assert.match(readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8"), /\*\*Version:\*\* 0\.10\.0/);
    // Bare `doctrina --version` still prints the CLI version.
    const v = runCli(["--version"], {});
    assert.match(v.stdout.trim(), /^\d+\.\d+\.\d+$/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("upgrade previews pending steps, applies with --write, and is then clean", () => {
  const tmp = initedProject();
  try {
    // Age the project: de-stamp the framework version.
    const idxPath = path.join(tmp, ".doctrina", "index.json");
    const index = JSON.parse(readFileSync(idxPath, "utf8"));
    index.framework_version = "0.1.0";
    writeFileSync(idxPath, JSON.stringify(index, null, 2) + "\n");

    const preview = runCli(["upgrade"], { cwd: tmp });
    assert.equal(preview.status, 1, preview.stdout);
    assert.match(preview.stdout, /migrate framework stamp/);

    const apply = runCli(["upgrade", "--write"], { cwd: tmp });
    assert.equal(apply.status, 0, apply.stderr || apply.stdout);

    const again = runCli(["upgrade"], { cwd: tmp });
    assert.equal(again.status, 0, again.stdout);
    assert.match(again.stdout, /nothing to upgrade/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("an abandoned change (ledger-only by design) does not fail the ledger↔index check", () => {
  const tmp = initedProject();
  try {
    runCli(["change", "new", "0001-oops", "wrong direction"], { cwd: tmp });
    const ab = runCli(["change", "abandon", "0001-oops", "--force"], { cwd: tmp });
    assert.equal(ab.status, 0, ab.stderr || ab.stdout);
    const r = runCli(["validate"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout);
    assert.ok(!/ledger and index disagree/.test(r.stdout), r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("close scopes the coverage gate to the change's touched capabilities", () => {
  const tmp = initedProject();
  try {
    // A deferred spec elsewhere in the tree (would fail an unscoped strict gate).
    runCli(["spec", "new", "elsewhere"], { cwd: tmp });
    writeFileSync(path.join(tmp, ".doctrina", "specs", "elsewhere", "spec.md"),
      "# Spec — elsewhere\n\n**Capability:** elsewhere\n**Status:** active\n**Implementation:** planned — deferred to Q4\n**Realizes:** n/a — internal\n**Version:** 0.1.0\n\n## Acceptance criteria\n\n1. [unverified] later — verified by `test/missing.test.js`.\n");

    // The change touches only "touched", whose criterion is covered.
    runCli(["spec", "new", "touched"], { cwd: tmp });
    runCli(["change", "new", "0001-touch", "touch it"], { cwd: tmp });
    const deltaDir = path.join(tmp, ".doctrina", "changes", "0001-touch", "specs", "touched");
    mkdirSync(deltaDir, { recursive: true });
    writeFileSync(path.join(deltaDir, "delta.md"),
      "# Spec Delta — capability: touched\n\n**Operation:** ADDED\n**Target spec on apply:** `.doctrina/specs/touched/spec.md`\n\n---\n\n# Spec — touched\n\n**Capability:** touched\n**Status:** active\n**Implementation:** implemented\n**Realizes:** n/a — internal\n**Version:** 0.1.0\n\n## Purpose\n\nTouch.\n\n## Acceptance criteria\n\n1. [inspected] touched — verified by `.doctrina/index.json`.\n");
    completeChange(tmp, "0001-touch");
    runCli(["index", "rebuild"], { cwd: tmp });

    const r = runCli(["close", "0001-touch"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /coverage \(scoped: touched\)/);
    assert.match(r.stdout, /closed/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ── Operator-review follow-ups (2026-07-19): delta scaffold, quiet backlog,
//    check/tick, batch close, ADR checkpoint, managed surface block. ──

test("work --capability scaffolds a prefilled delta; --quiet suppresses the playbook", () => {
  const tmp = initedProject();
  try {
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const r = runCli(["work", "add refunds", "--capability", "billing"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const deltaPath = path.join(tmp, ".doctrina", "changes", "0001-refunds", "specs", "billing", "delta.md");
    assert.ok(existsSync(deltaPath), "delta.md must be scaffolded for a pinned capability");
    const delta = readFileSync(deltaPath, "utf8");
    assert.match(delta, /^\*\*Operation:\*\* MODIFIED$/m, "existing spec -> MODIFIED prefilled");
    assert.match(r.stdout, /already scaffolded/);

    // No spec yet -> ADDED prefilled; --quiet prints one line, no playbook.
    const q = runCli(["work", "add invoices", "--capability", "invoicing", "--quiet"], { cwd: tmp });
    assert.equal(q.status, 0, q.stdout + q.stderr);
    const qDelta = readFileSync(path.join(tmp, ".doctrina", "changes", "0002-invoices", "specs", "invoicing", "delta.md"), "utf8");
    assert.match(qDelta, /^\*\*Operation:\*\* ADDED$/m, "missing spec -> ADDED prefilled");
    assert.match(q.stdout, /opened .*0002-invoices/);
    assert.doesNotMatch(q.stdout, /Execute in order/, "--quiet must not print the playbook");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change tick lists unchecked boxes with ordinals and ticks them (--all)", () => {
  const tmp = initedProject();
  try {
    runCli(["change", "new", "0001-x", "x"], { cwd: tmp });

    // Scaffold placeholders: listed as such, and refused by tick — an empty
    // box ticked is how a hollow change games the archive gate.
    const raw = runCli(["change", "tick", "0001-x"], { cwd: tmp });
    assert.match(raw.stdout, /scaffold placeholder/);
    const refuseAll = runCli(["change", "tick", "0001-x", "--all"], { cwd: tmp });
    assert.equal(refuseAll.status, 2, refuseAll.stdout + refuseAll.stderr);
    assert.match(refuseAll.stderr, /placeholder/);
    const refuseOne = runCli(["change", "tick", "0001-x", "1"], { cwd: tmp });
    assert.equal(refuseOne.status, 2);

    planTasks(tmp, "0001-x");
    const list = runCli(["change", "tick", "0001-x"], { cwd: tmp });
    assert.equal(list.status, 0, list.stdout + list.stderr);
    assert.match(list.stdout, /1\./, "must list ordinals");
    assert.match(list.stdout, /tasks\.md/);

    // Change 0334: "Automated checks pass" needs a declared gate.
    writeFileSync(path.join(tmp, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "ok", run: "node -e \"\"" }] }));
    const one = runCli(["change", "tick", "0001-x", "1"], { cwd: tmp });
    assert.match(one.stdout, /ticked 1 box/);
    const all = runCli(["change", "tick", "0001-x", "--all"], { cwd: tmp });
    assert.match(all.stdout, /ticked \d+ box/);
    const again = runCli(["change", "tick", "0001-x"], { cwd: tmp });
    assert.match(again.stdout, /no unchecked boxes/);
    // The archive verification gate is now clear.
    const tasks = readFileSync(path.join(tmp, ".doctrina", "changes", "0001-x", "tasks.md"), "utf8");
    assert.ok(!tasks.includes("- [ ]"), "tasks.md must have no unchecked boxes left");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("change check reports ops errors and archive blockers before close, then ok when ready", () => {
  const tmp = initedProject();
  try {
    runCli(["spec", "new", "billing"], { cwd: tmp });
    runCli(["work", "tighten billing", "--capability", "billing", "--quiet"], { cwd: tmp });
    const id = "0001-tighten-billing";
    const deltaPath = path.join(tmp, ".doctrina", "changes", id, "specs", "billing", "delta.md");
    // An ops block with an op that must fail (no criterion #9).
    writeFileSync(deltaPath, readFileSync(deltaPath, "utf8") +
      "\n```ops\nset-criterion 9: verified\n```\n");
    const bad = runCli(["change", "check", id], { cwd: tmp });
    assert.equal(bad.status, 1, bad.stdout + bad.stderr);
    assert.match(bad.stdout, /scaffold placeholder/, "check must flag the never-planned tasks");
    assert.match(bad.stdout, /apply would refuse/);
    assert.match(bad.stdout, /unchecked task/);

    // Fix the ops block, plan the tasks, tick everything: check goes green.
    writeFileSync(deltaPath, readFileSync(deltaPath, "utf8").replace("set-criterion 9: verified", "bump-version patch"));
    // Change 0334: "Automated checks pass" needs a declared gate.
    writeFileSync(path.join(tmp, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "ok", run: "node -e \"\"" }] }));
    planTasks(tmp, id);
    runCli(["change", "tick", id, "--all"], { cwd: tmp });
    const good = runCli(["change", "check", id], { cwd: tmp });
    assert.equal(good.status, 0, good.stdout + good.stderr);
    assert.match(good.stdout, /ready to close/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("close accepts multiple ids and runs the ADR checkpoint advisory", () => {
  const tmp = initedProject();
  try {
    // An accepted ADR whose text cites the capability the change touches.
    runCli(["decision", "new", "Billing goes through the ledger"], { cwd: tmp });
    const adrName = readdirSync(path.join(tmp, ".doctrina", "decisions")).find((f) => f.startsWith("0001"));
    const adrFull = path.join(tmp, ".doctrina", "decisions", adrName);
    writeFileSync(adrFull, readFileSync(adrFull, "utf8") + "\nAll billing writes go through the ledger.\n");
    writeAdrBody(tmp);
    runCli(["decision", "accept", "0001"], { cwd: tmp });

    // Change 0334: "Automated checks pass" needs a declared gate.
    writeFileSync(path.join(tmp, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "ok", run: "node -e \"\"" }] }));
    const mkChange = (id, cap) => {
      runCli(["change", "new", id, "touch " + cap], { cwd: tmp });
      const deltaDir = path.join(tmp, ".doctrina", "changes", id, "specs", cap);
      mkdirSync(deltaDir, { recursive: true });
      writeFileSync(path.join(deltaDir, "delta.md"),
        "# Spec Delta — capability: " + cap + "\n\n**Operation:** ADDED\n**Target spec on apply:** `.doctrina/specs/" + cap + "/spec.md`\n\n---\n\n# Spec — " + cap + "\n\n**Capability:** " + cap + "\n**Status:** active\n**Implementation:** implemented\n**Realizes:** n/a — internal\n**Version:** 0.1.0\n\n## Purpose\n\nX.\n\n## Acceptance criteria\n\n1. [inspected] present — verified by `.doctrina/index.json`.\n");
      planTasks(tmp, id);
      runCli(["change", "tick", id, "--all"], { cwd: tmp });
    };
    mkChange("0002-a", "billing");
    mkChange("0003-b", "reporting");
    runCli(["index", "rebuild"], { cwd: tmp });

    const r = runCli(["close", "0002-a", "0003-b"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /ADR checkpoint/);
    assert.match(r.stdout, /ADR 0001/, "close must name the accepted ADR citing billing");
    assert.match(r.stdout, /decision supersede/);
    // No fix-shaped lesson anywhere: no skills section at all (change 0202).
    assert.doesNotMatch(r.stdout, /skills \(advisory\)/);
    assert.match(r.stdout, /all 2 changes closed/);
    assert.ok(!existsSync(path.join(tmp, ".doctrina", "changes", "0002-a")));
    assert.ok(!existsSync(path.join(tmp, ".doctrina", "changes", "0003-b")));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init writes a current surface block; templates update regenerates a stale or missing one", () => {
  const tmp = initedProject();
  try {
    // Fresh init: check is clean on the surface block.
    const fresh = runCli(["templates", "check"], { cwd: tmp });
    assert.match(fresh.stdout, /doctrina:surface block current/);

    // Corrupt the block (the in-block prime entry): check flags it,
    // update --write regenerates it.
    const agentsPath = path.join(tmp, "AGENTS.md");
    writeFileSync(agentsPath, readFileSync(agentsPath, "utf8").replace("`doctrina prime (session start)`", "`doctrina removed-cmd`"));
    const stale = runCli(["templates", "check"], { cwd: tmp });
    assert.equal(stale.status, 1, stale.stdout + stale.stderr);
    assert.match(stale.stdout, /surface block is stale/);
    const upd = runCli(["templates", "update", "--write"], { cwd: tmp });
    assert.equal(upd.status, 0, upd.stdout + upd.stderr);
    assert.match(readFileSync(agentsPath, "utf8"), /`doctrina prime \(session start\)`/);
    assert.equal(runCli(["templates", "check"], { cwd: tmp }).status, 0);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("upgrade --write replaces a legacy hand-written surface section with the managed block", () => {
  const tmp = initedProject();
  try {
    // Simulate a project scaffolded by an older CLI: no markers, a
    // hand-written surface section that omits prime/handoff/doctor.
    const agentsPath = path.join(tmp, "AGENTS.md");
    const legacy = readFileSync(agentsPath, "utf8").replace(
      /<!--\s*doctrina:surface:begin[\s\S]*?doctrina:surface:end\s*-->/,
      "## Doctrina command surface (reach for these)\n\n- `doctrina status` and `doctrina validate --fix`\n\nFull list: `doctrina --help`.",
    );
    writeFileSync(agentsPath, legacy);

    const preview = runCli(["upgrade"], { cwd: tmp });
    assert.equal(preview.status, 1, "preview must report pending steps");
    assert.match(preview.stdout, /replace the hand-written/);

    const r = runCli(["upgrade", "--write"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const upgraded = readFileSync(agentsPath, "utf8");
    assert.match(upgraded, /doctrina:surface:begin/);
    assert.match(upgraded, /`doctrina prime/, "upgraded hub must surface prime");
    assert.match(upgraded, /`doctrina handoff/, "upgraded hub must surface handoff");
    assert.ok(!upgraded.includes("## Doctrina command surface (reach for these)"),
      "legacy section body must be replaced");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("index stays in sync after skill new/sync and spec new (no CLI-made drift)", () => {
  const tmp = initedProject();
  try {
    runCli(["skill", "new", "db-migration"], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    const skillPath = path.join(tmp, ".doctrina", "skills", "db-migration.md");
    writeFileSync(skillPath, readFileSync(skillPath, "utf8").replace(/^description:.*$/m, "description: run DB migrations safely"));
    runCli(["skill", "sync"], { cwd: tmp });
    const check = runCli(["index", "rebuild", "--check"], { cwd: tmp });
    assert.equal(check.status, 0, "CLI writes left the index drifted:\n" + check.stdout + check.stderr);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("clarify --lang forces the lexicon over detection", () => {
  const tmp = initedProject();
  try {
    // Mostly-English file where PT "some" (the verb sumir) appears — the
    // detection heuristic reads it as EN and flags it; --lang pt must not.
    const p = path.join(tmp, "nota.md");
    writeFileSync(p, "# Note\n\nThe button must not disappear: o botao nao pode simplesmente some da tela.\n");
    const en = runCli(["clarify", "nota.md"], { cwd: tmp });
    assert.equal(en.status, 1, "EN lexicon should flag 'some'");
    const pt = runCli(["clarify", "nota.md", "--lang", "pt"], { cwd: tmp });
    assert.equal(pt.status, 0, pt.stdout + pt.stderr);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate warns early on a delta with a missing or malformed Operation header", () => {
  const tmp = initedProject();
  try {
    runCli(["change", "new", "0001-x", "x"], { cwd: tmp });
    const deltaDir = path.join(tmp, ".doctrina", "changes", "0001-x", "specs", "billing");
    mkdirSync(deltaDir, { recursive: true });
    writeFileSync(path.join(deltaDir, "delta.md"), "# Spec Delta — capability: billing\n\nno operation header\n");
    const r = runCli(["validate"], { cwd: tmp });
    assert.match(r.stdout, /has no \*\*Operation:\*\* header/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("templates check verifies installed adapters still point at AGENTS.md", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme", "--agent", "claude"], { cwd: tmp });
    const okRun = runCli(["templates", "check"], { cwd: tmp });
    assert.match(okRun.stdout, /adapter CLAUDE\.md: points at AGENTS\.md/);

    // Break the pointer: the adapter no longer references the hub.
    const adapterPath = path.join(tmp, "CLAUDE.md");
    writeFileSync(adapterPath, "# CLAUDE.md\n\nProject notes only.\n");
    const broken = runCli(["templates", "check"], { cwd: tmp });
    assert.equal(broken.status, 1, broken.stdout + broken.stderr);
    assert.match(broken.stdout, /adapter CLAUDE\.md no longer references AGENTS\.md/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("close refuses a change that alters a documented surface with no docs change", () => {
  // D2: the docs phase scheduled after the work never happens, so the gate
  // sits inside the close. Needs a git repo — the gate reads what moved.
  const tmp = initedProject();
  try {
    spawnSync("git", ["init", "-q"], { cwd: tmp });
    spawnSync("git", ["add", "-A"], { cwd: tmp });
    spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "base"], { cwd: tmp });

    runCli(["change", "new", "0001-flagged", "add a flag"], { cwd: tmp });
    const proposalPath = path.join(tmp, ".doctrina", "changes", "0001-flagged", "proposal.md");
    writeFileSync(proposalPath, readFileSync(proposalPath, "utf8").replace(
      "## Why", "## Why\n\nTeach `doctrina validate` the `--frobnicate` flag.\n\n## Why (cont)",
    ));
    completeChange(tmp, "0001-flagged");

    const blocked = runCli(["close", "0001-flagged"], { cwd: tmp });
    assert.equal(blocked.status, 1, blocked.stdout + blocked.stderr);
    assert.match(blocked.stdout + blocked.stderr, /documented surface/);
    assert.ok(existsSync(path.join(tmp, ".doctrina", "changes", "0001-flagged")),
      "a refused close must not archive the change");

    // --force closes anyway and records the gap, matching archive --force.
    const forced = runCli(["close", "0001-flagged", "--force"], { cwd: tmp });
    assert.equal(forced.status, 0, forced.stdout + forced.stderr);
    assert.match(forced.stdout, /recorded the docs gap/);
    // The gap is written in the ledger's own entry grammar (change 0046), so
    // the record a reader can find is the same record the parser can read.
    const ledger = readFileSync(path.join(tmp, ".doctrina", "changes", "archive", "LEDGER.md"), "utf8");
    assert.match(ledger, /0001-flagged — docs gap: closed with --force/);
    const gap = parseLedger(ledger).entries.find((e) => e.kind === "gap");
    assert.ok(gap && gap.id === "0001-flagged", "the docs gap must parse as a gap entry");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("close passes the docs gate when documentation moves with the change", () => {
  const tmp = initedProject();
  try {
    spawnSync("git", ["init", "-q"], { cwd: tmp });
    spawnSync("git", ["add", "-A"], { cwd: tmp });
    spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "base"], { cwd: tmp });

    runCli(["change", "new", "0001-documented", "add a flag"], { cwd: tmp });
    const proposalPath = path.join(tmp, ".doctrina", "changes", "0001-documented", "proposal.md");
    writeFileSync(proposalPath, readFileSync(proposalPath, "utf8").replace(
      "## Why", "## Why\n\nTeach `doctrina validate` the `--frobnicate` flag.\n\n## Why (cont)",
    ));
    completeChange(tmp, "0001-documented");

    // The docs move with it.
    mkdirSync(path.join(tmp, "docs", "en"), { recursive: true });
    writeFileSync(path.join(tmp, "docs", "en", "cli-reference.md"), "# CLI reference\n\n`--frobnicate`\n");

    const r = runCli(["close", "0001-documented"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /documentation moved with it/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("close's docs gate stays quiet on a change touching no documented surface", () => {
  const tmp = initedProject();
  try {
    spawnSync("git", ["init", "-q"], { cwd: tmp });
    runCli(["change", "new", "0001-internal", "internal tidy"], { cwd: tmp });
    completeChange(tmp, "0001-internal");
    const r = runCli(["close", "0001-internal"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /touches no documented surface/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ── C1: adding an adapter must not destroy project content ──

test("adapter add is strictly additive: AGENTS.md and product.md stay byte-identical", () => {
  const tmp = initedProject();
  try {
    // Author content into both sources of truth.
    const agentsPath = path.join(tmp, "AGENTS.md");
    const productPath = path.join(tmp, ".doctrina", "product.md");
    writeFileSync(agentsPath, readFileSync(agentsPath, "utf8") + "\nCUSTOM RULE: never use float for money\n");
    writeFileSync(productPath, readFileSync(productPath, "utf8") + "\n## Vision\n\nReal product vision.\n");
    const agentsBefore = readFileSync(agentsPath);
    const productBefore = readFileSync(productPath);

    const r = runCli(["adapter", "add", "gemini"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(existsSync(path.join(tmp, "GEMINI.md")));
    assert.deepEqual(readFileSync(agentsPath), agentsBefore, "AGENTS.md must be byte-identical");
    assert.deepEqual(readFileSync(productPath), productBefore, "product.md must be byte-identical");

    // Round trip returns the tree to its exact prior state.
    const rm = runCli(["adapter", "remove", "gemini"], { cwd: tmp });
    assert.equal(rm.status, 0, rm.stdout + rm.stderr);
    assert.ok(!existsSync(path.join(tmp, "GEMINI.md")));
    assert.deepEqual(readFileSync(agentsPath), agentsBefore);
    assert.deepEqual(readFileSync(productPath), productBefore);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init --force refuses to overwrite authored content and names what it declined", () => {
  const tmp = initedProject();
  try {
    const agentsPath = path.join(tmp, "AGENTS.md");
    const productPath = path.join(tmp, ".doctrina", "product.md");
    writeFileSync(agentsPath, readFileSync(agentsPath, "utf8") + "\nCUSTOM RULE: never use float for money\n");
    writeFileSync(productPath, readFileSync(productPath, "utf8") + "\n## Vision\n\nReal product vision.\n");
    const agentsBefore = readFileSync(agentsPath);
    const productBefore = readFileSync(productPath);

    const r = runCli(["init", "--agent", "gemini", "--force", "--non-interactive"], { cwd: tmp });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /would overwrite content you wrote/);
    assert.match(r.stderr, /AGENTS\.md/);
    assert.match(r.stderr, /product\.md/);
    assert.match(r.stderr, /adapter add/, "it must point at the additive command");
    assert.deepEqual(readFileSync(agentsPath), agentsBefore, "nothing may be written on refusal");
    assert.deepEqual(readFileSync(productPath), productBefore);

    // The explicit opt-in still works, so the escape hatch exists.
    const forced = runCli(
      ["init", "--force", "--overwrite-content", "--non-interactive", "--project-name", "X", "--project-description", "y"],
      { cwd: tmp },
    );
    assert.equal(forced.status, 0, forced.stdout + forced.stderr);
    assert.ok(!readFileSync(agentsPath, "utf8").includes("CUSTOM RULE"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init --force still re-scaffolds a pristine project", () => {
  const tmp = initedProject();
  try {
    const r = runCli(["init", "--force", "--non-interactive", "--project-name", "P", "--project-description", "d"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("adapter list distinguishes installed, available, and native", () => {
  const tmp = initedProject();
  try {
    runCli(["adapter", "add", "gemini"], { cwd: tmp });
    const r = runCli(["adapter", "list"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /installed\s+gemini/);
    assert.match(r.stdout, /available\s+claude/);
    // amp/codex/devin/factory/jules read AGENTS.md natively and install nothing;
    // "no adapter installed" and "no adapter needed" used to be indistinguishable.
    assert.match(r.stdout, /native\s+codex/);
    assert.match(r.stdout, /reads AGENTS\.md directly/);

    const nativeAdd = runCli(["adapter", "add", "codex"], { cwd: tmp });
    assert.equal(nativeAdd.status, 0);
    assert.match(nativeAdd.stdout, /nothing to install/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("adapter add resolves a project-local adapter and prefers it over a bundled one", () => {
  const tmp = initedProject();
  try {
    const dir = path.join(tmp, ".doctrina", "templates", "adapters", "my-agent");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, "MY-AGENT.md.template"), "# MY-AGENT — {{PROJECT_NAME}}\n\n@{{AGENTS_MD_PATH}}\n");

    const list = runCli(["adapter", "list"], { cwd: tmp });
    assert.match(list.stdout, /my-agent/);
    assert.match(list.stdout, /project template/);

    const r = runCli(["adapter", "add", "my-agent"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const body = readFileSync(path.join(tmp, "MY-AGENT.md"), "utf8");
    assert.match(body, /@AGENTS\.md/, "the pointer token must be substituted");

    // A project adapter overriding a bundled name wins.
    const override = path.join(tmp, ".doctrina", "templates", "adapters", "gemini");
    mkdirSync(override, { recursive: true });
    writeFileSync(path.join(override, "GEMINI.md.template"), "# custom gemini\n\n@{{AGENTS_MD_PATH}}\n");
    runCli(["adapter", "add", "gemini"], { cwd: tmp });
    assert.match(readFileSync(path.join(tmp, "GEMINI.md"), "utf8"), /custom gemini/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("adapter remove keeps a file the user edited unless --force", () => {
  const tmp = initedProject();
  try {
    runCli(["adapter", "add", "gemini"], { cwd: tmp });
    const p = path.join(tmp, "GEMINI.md");
    writeFileSync(p, readFileSync(p, "utf8") + "\nMY OWN NOTE\n");

    const kept = runCli(["adapter", "remove", "gemini"], { cwd: tmp });
    assert.equal(kept.status, 0, kept.stdout + kept.stderr);
    assert.ok(existsSync(p), "an edited adapter file is the user's now");
    assert.match(kept.stdout, /kept/);

    const forced = runCli(["adapter", "remove", "gemini", "--force"], { cwd: tmp });
    assert.equal(forced.status, 0, forced.stdout + forced.stderr);
    assert.ok(!existsSync(p));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ── C4: the surface block has one canonical position ──

test("init and upgrade place the surface block at the same position, idempotently", () => {
  const fresh = initedProject();
  const upgraded = initedProject();
  try {
    // Simulate a pre-0.13 tree: no block at all, older framework stamp.
    const agentsPath = path.join(upgraded, "AGENTS.md");
    writeFileSync(agentsPath, readFileSync(agentsPath, "utf8").replace(
      /<!--\s*doctrina:surface:begin[\s\S]*?doctrina:surface:end\s*-->\n*/, ""));
    const idxPath = path.join(upgraded, ".doctrina", "index.json");
    const idx = JSON.parse(readFileSync(idxPath, "utf8"));
    idx.framework_version = "0.11.0";
    writeFileSync(idxPath, JSON.stringify(idx, null, 2) + "\n");

    const r = runCli(["upgrade", "--write"], { cwd: upgraded });
    assert.equal(r.status, 0, r.stdout + r.stderr);

    // Same section order, block included — not appended at the end.
    const order = (root) => readFileSync(path.join(root, "AGENTS.md"), "utf8")
      .split(/\r?\n/)
      .filter((l) => /^##\s+/.test(l) || /doctrina:surface:begin/.test(l))
      .map((l) => (/doctrina:surface:begin/.test(l) ? "<<surface>>" : l.trim()));
    assert.deepEqual(order(upgraded), order(fresh),
      "upgrade must produce the same layout as a fresh init");

    // And the block is not last: sections follow it.
    const o = order(upgraded);
    assert.ok(o.indexOf("<<surface>>") < o.length - 1, "the block must not land at the end of the file");

    // Idempotent: a second upgrade changes nothing.
    const before = readFileSync(path.join(upgraded, "AGENTS.md"));
    runCli(["upgrade", "--write"], { cwd: upgraded });
    assert.deepEqual(readFileSync(path.join(upgraded, "AGENTS.md")), before,
      "a second upgrade must be a no-op");
  } finally {
    rmSync(fresh, { recursive: true, force: true });
    rmSync(upgraded, { recursive: true, force: true });
  }
});

test("upgrade preview shows the block content and its destination, not a one-liner", () => {
  const tmp = initedProject();
  try {
    // Stale block: the preview must show which lines change.
    const agentsPath = path.join(tmp, "AGENTS.md");
    writeFileSync(agentsPath, readFileSync(agentsPath, "utf8")
      .replace("`doctrina prime (session start)`", "`doctrina gone`"));
    const stale = runCli(["templates", "update"], { cwd: tmp });
    assert.equal(stale.status, 1, "preview exits 1 while updates are pending");
    assert.match(stale.stdout, /- .*doctrina gone/, "preview must show the removed line");
    assert.match(stale.stdout, /\+ .*doctrina prime/, "preview must show the added line");

    // Missing block: the preview must name the destination.
    writeFileSync(agentsPath, readFileSync(agentsPath, "utf8").replace(
      /<!--\s*doctrina:surface:begin[\s\S]*?doctrina:surface:end\s*-->\n*/, ""));
    const missing = runCli(["templates", "update"], { cwd: tmp });
    assert.match(missing.stdout, /insert the generated doctrina:surface command block after "## Working from intent/);
    assert.match(missing.stdout, /doctrina:surface:begin/, "preview must show the block body");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ── C5: one definition of a correct index.json ──

test("a freshly inited tree needs zero templates update operations", () => {
  // The invariant that stops the next artifact category drifting the same
  // way: `init` writes from the same schema `templates check` measures.
  const tmp = initedProject();
  try {
    const update = runCli(["templates", "update"], { cwd: tmp });
    assert.equal(update.status, 0,
      `a new project is born needing a scaffold update:\n${update.stdout}`);
    assert.match(update.stdout, /already follows the current template shape/);
    assert.equal(runCli(["templates", "check"], { cwd: tmp }).status, 0);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init writes every artifact category the schema declares", async () => {
  const { ARTIFACT_CATEGORIES } = await import("../src/lib/index-json.js");
  const tmp = initedProject();
  try {
    const idx = JSON.parse(readFileSync(path.join(tmp, ".doctrina", "index.json"), "utf8"));
    for (const cat of ARTIFACT_CATEGORIES) {
      assert.ok(Array.isArray(idx.artifacts[cat]),
        `init wrote no "${cat}" category, but the schema declares it`);
    }
    assert.equal(idx.framework_version, JSON.parse(
      readFileSync(path.resolve(here, "..", "package.json"), "utf8")).version,
      "the framework stamp must be the running CLI's version");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ── C8: git-dependent commands survive a repo with no commits ──

test("every git-dependent command handles a repo with no commits", () => {
  // A brand-new project is the most common state in which someone explores
  // the CLI, and `metrics` answered it with raw git plumbing:
  //   "fatal: your current branch 'master' does not have any commits yet"
  // No commits is a VALID state, not a failure.
  const tmp = initedProject();
  try {
    spawnSync("git", ["init", "-q"], { cwd: tmp });

    // Commands that read history must degrade, not error.
    for (const argv of [["metrics"], ["report"], ["review"], ["skill", "suggest"]]) {
      const r = runCli(argv, { cwd: tmp });
      assert.equal(r.status, 0,
        `\`doctrina ${argv.join(" ")}\` on a repo with no commits exited ${r.status}:\n${r.stderr}`);
      assert.doesNotMatch(r.stdout + r.stderr, /fatal:/,
        `\`doctrina ${argv.join(" ")}\` leaked a git plumbing error`);
    }

    // metrics explains the state in the user's terms.
    const metrics = runCli(["metrics"], { cwd: tmp });
    assert.match(metrics.stdout, /no history to measure yet/);
    assert.match(metrics.stdout, /no commits yet/);

    // context --diff cannot honour the request, but says why in plain terms.
    const ctx = runCli(["context", "--diff", "HEAD"], { cwd: tmp });
    assert.notEqual(ctx.status, 0, "a diff that cannot be computed must not report success");
    assert.match(ctx.stderr, /no commits yet/);
    assert.doesNotMatch(ctx.stderr, /bad revision/, "no raw git plumbing in the message");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("git-dependent commands handle a directory that is not a repo at all", () => {
  const tmp = initedProject();
  try {
    for (const argv of [["metrics"], ["report"], ["skill", "suggest"]]) {
      const r = runCli(argv, { cwd: tmp });
      assert.equal(r.status, 0,
        `\`doctrina ${argv.join(" ")}\` outside a repo exited ${r.status}:\n${r.stderr}`);
      assert.doesNotMatch(r.stdout + r.stderr, /fatal:/);
    }
    assert.match(runCli(["metrics"], { cwd: tmp }).stdout, /not a git repository/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ── C9: consent before destruction; no silent blank scaffolds ──

test("change abandon refuses to delete without confirmation", () => {
  const tmp = initedProject();
  try {
    runCli(["change", "new", "0001-doomed", "doomed"], { cwd: tmp });
    const dir = path.join(tmp, ".doctrina", "changes", "0001-doomed");

    // Non-interactive and no --force: it must NOT delete. The ledger line
    // abandon writes is good practice and is not a substitute for consent.
    const refused = runCli(["change", "abandon", "0001-doomed"], { cwd: tmp });
    assert.notEqual(refused.status, 0, refused.stdout + refused.stderr);
    assert.ok(existsSync(dir), "a refused abandon must delete nothing");
    assert.match(refused.stdout, /About to delete/, "it must show what it would delete");
    assert.match(refused.stdout, /cannot be undone/);
    assert.match(refused.stderr, /--force/, "it must name the non-interactive escape");

    const forced = runCli(["change", "abandon", "0001-doomed", "--force"], { cwd: tmp });
    assert.equal(forced.status, 0, forced.stdout + forced.stderr);
    assert.ok(!existsSync(dir));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("init refuses a blank description instead of scaffolding one silently", () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "doctrina-blank-"));
  try {
    // No --project-description, no --intake, no TTY: it used to read EOF,
    // accept "", and scaffold a project with an empty description.
    const r = runCli(["init", "--project-name", "X"], { cwd: tmp });
    assert.notEqual(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stderr, /no project description/);
    assert.ok(!existsSync(path.join(tmp, "AGENTS.md")), "nothing may be scaffolded on refusal");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// The definition-of-done invariant: no mutating command may destroy
// user-authored content without its documented opt-in.
test("no mutating command destroys user-authored content", () => {
  const tmp = initedProject();
  try {
    const agentsPath = path.join(tmp, "AGENTS.md");
    const productPath = path.join(tmp, ".doctrina", "product.md");
    writeFileSync(agentsPath, readFileSync(agentsPath, "utf8") + "\nCUSTOM RULE: never use float for money\n");
    writeFileSync(productPath, readFileSync(productPath, "utf8") + "\n## Vision\n\nReal product vision.\n");
    const agentsBefore = readFileSync(agentsPath);
    const productBefore = readFileSync(productPath);

    runCli(["change", "new", "0001-x", "x"], { cwd: tmp });

    // Commands whose documented contract is to leave both sources of truth
    // untouched. Byte-identity is the assertion.
    const mustNotTouch = [
      ["adapter", "add", "gemini"],
      ["adapter", "remove", "gemini"],
      ["templates", "update", "--write"],
      ["upgrade", "--write"],
      ["validate", "--fix"],
      ["index", "rebuild"],
      ["skill", "new", "a-lesson"],
      ["spec", "new", "billing"],
      ["decision", "new", "Some decision"],
      ["change", "tick", "0001-x"],
      ["init", "--agent", "claude", "--force", "--non-interactive"],
    ];
    for (const argv of mustNotTouch) {
      runCli(argv, { cwd: tmp });
      assert.deepEqual(readFileSync(agentsPath), agentsBefore,
        `\`doctrina ${argv.join(" ")}\` modified authored AGENTS.md content`);
      assert.deepEqual(readFileSync(productPath), productBefore,
        `\`doctrina ${argv.join(" ")}\` modified authored product.md content`);
    }

    // `intent add` is the documented exception: appending an [SC] anchor to
    // product.md is its whole job. The invariant it must still honour is
    // APPEND-ONLY — nothing the user wrote may be rewritten or dropped.
    const r = runCli(["intent", "add", "Ship faster"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    // Compare content, not line endings: the CLI writes LF throughout, so
    // on a CRLF checkout a rewrite normalises endings without touching a
    // single character the user typed.
    const norm = (s) => String(s).replace(/\r\n/g, "\n");
    const after = norm(readFileSync(productPath, "utf8"));
    for (const line of norm(productBefore.toString("utf8")).split("\n")) {
      if (line.trim() === "") continue;
      assert.ok(after.includes(line),
        `\`doctrina intent add\` dropped or rewrote an authored line: ${line}`);
    }
    assert.match(after, /Ship faster/, "the anchor it promised to add must be there");
    assert.deepEqual(readFileSync(agentsPath), agentsBefore,
      "`doctrina intent add` must not touch AGENTS.md at all");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ── M1: .doctrina/templates/ is a real override point ──

test("a project-local template overrides the bundled one, per file", () => {
  const tmp = initedProject();
  try {
    // `init` creates .doctrina/templates/ in every project and nothing ever
    // read it. Now a file dropped there wins.
    const dir = path.join(tmp, ".doctrina", "templates");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, "spec.md.template"),
      "# Spec — {{CAPABILITY}}\n\n**Capability:** {{CAPABILITY}}\n**Status:** draft\n**Version:** 0.1.0\n\n## House rule\n\nOurs, not the bundled one.\n");

    const r = runCli(["spec", "new", "billing"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const spec = readFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"), "utf8");
    assert.match(spec, /## House rule/, "the project template must win");
    assert.match(spec, /\*\*Capability:\*\* billing/, "tokens must still substitute");
    assert.match(r.stdout, /project template/, "the CLI must say where the template came from");

    // Per FILE: a template NOT overridden still comes from the bundle.
    const skill = runCli(["skill", "new", "a-lesson"], { cwd: tmp });
    assert.equal(skill.status, 0, skill.stdout + skill.stderr);
    assert.doesNotMatch(skill.stdout, /project template/,
      "a template with no local override must fall back to the bundled copy");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("templates list labels each entry with where it resolved from", () => {
  const tmp = initedProject();
  try {
    const before = runCli(["templates", "list"], { cwd: tmp });
    assert.equal(before.status, 0, before.stderr);
    assert.match(before.stdout, /bundled/);
    assert.match(before.stdout, /Drop a file there/, "it must say how to override");

    mkdirSync(path.join(tmp, ".doctrina", "templates"), { recursive: true });
    writeFileSync(path.join(tmp, ".doctrina", "templates", "skill.md.template"), "# {{SKILL_NAME}}\n");
    const after = runCli(["templates", "list"], { cwd: tmp });
    assert.match(after.stdout, /skill\.md\.template.*project.*overrides bundled/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("an empty .doctrina/templates/ behaves exactly as before", () => {
  const tmp = initedProject();
  try {
    // The scaffolded directory holds only .gitkeep; nothing may change.
    for (const argv of [["spec", "new", "billing"], ["skill", "new", "x"], ["decision", "new", "A choice"]]) {
      const r = runCli(argv, { cwd: tmp });
      assert.equal(r.status, 0, `${argv.join(" ")}: ${r.stdout}${r.stderr}`);
      assert.doesNotMatch(r.stdout, /project template/);
    }
    assert.equal(runCli(["validate"], { cwd: tmp }).status, 0);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ── Change 0033: the runtime gate runs in the close and in CI. ──
//
// RT01–RT05 lived in lib/runtime.js with no default driver behind them:
// `close` did not run them, `validate` only under --runtime, and the
// published action not at all. These pin the two drivers that now do, and
// the silence that must NOT read as a pass.

// A contract declaring one wiring row, plus the workflow it names. When
// `exported` is false the workflow has no env: block, so the declaration
// does not hold (RT01) — the "I set the variable in CI and nothing saw it"
// case, which every structural gate is blind to.
function wiringFixture(tmp, { exported }) {
  mkdirSync(path.join(tmp, ".doctrina", "contracts"), { recursive: true });
  mkdirSync(path.join(tmp, ".github", "workflows"), { recursive: true });
  writeFileSync(path.join(tmp, ".doctrina", "contracts", "system.md"),
    "# Contract — system\n\n**Status:** active\n**Last updated:** 2026-09-07\n\n## Wiring\n\n" +
    "| Variable     | Origin | Workflow                  | Job/Step | Consumer  |\n" +
    "|--------------|--------|---------------------------|----------|-----------|\n" +
    "| AXE_SEVERITY | vars   | .github/workflows/e2e.yml | test     | config.py |\n");
  writeFileSync(path.join(tmp, ".github", "workflows", "e2e.yml"),
    "name: e2e\non: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest\n" +
    (exported ? "    env:\n      AXE_SEVERITY: ${{ vars.AXE_SEVERITY }}\n" : "") +
    "    steps:\n      - run: behave\n");
  runCli(["index", "rebuild"], { cwd: tmp });
}

test("close refuses a change whose declared wiring does not hold, and closes once it does", () => {
  const tmp = initedProject();
  try {
    wiringFixture(tmp, { exported: false });
    runCli(["change", "new", "0001-wired", "wire the severity"], { cwd: tmp });
    completeChange(tmp, "0001-wired");

    const blocked = runCli(["close", "0001-wired"], { cwd: tmp });
    assert.equal(blocked.status, 1, blocked.stdout + blocked.stderr);
    assert.match(blocked.stdout, /runtime/);
    assert.match(blocked.stdout + blocked.stderr, /RT01/);
    assert.match(blocked.stdout, /close stopped at "runtime"/);
    assert.match(blocked.stdout, /doctrina contract check/, "it must name the command that reruns the gate");
    assert.ok(existsSync(path.join(tmp, ".doctrina", "changes", "0001-wired")),
      "a refused close must not archive the change");

    // The declaration holds once the workflow exports it — same change, same
    // command, and now the close runs through.
    wiringFixture(tmp, { exported: true });
    const ok = runCli(["close", "0001-wired"], { cwd: tmp });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, /1 declared row holds/);
    assert.match(ok.stdout, /closed/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("close's runtime gate reports an undeclared surface as unchecked, never as passing", () => {
  const tmp = initedProject();
  try {
    // A contract with no Wiring/Selectors rows: nothing to check is not the
    // same as nothing wrong, and a green line here would be the exact false
    // confidence the gate exists to prevent.
    mkdirSync(path.join(tmp, ".doctrina", "contracts"), { recursive: true });
    writeFileSync(path.join(tmp, ".doctrina", "contracts", "system.md"),
      "# Contract — system\n\n**Status:** active\n**Last updated:** 2026-09-07\n\n## Ports\n\n| Service | Port |\n|---|---|\n| api | 8080 |\n");
    runCli(["index", "rebuild"], { cwd: tmp });
    runCli(["change", "new", "0001-quiet", "no runtime surface"], { cwd: tmp });
    completeChange(tmp, "0001-quiet");

    const r = runCli(["close", "0001-quiet"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /the runtime surface is unchecked/);
    assert.match(r.stdout, /closed/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("a project with no contracts closes unchanged, the runtime gate saying so", () => {
  const tmp = initedProject();
  try {
    runCli(["change", "new", "0001-plain", "no contracts at all"], { cwd: tmp });
    completeChange(tmp, "0001-plain");
    const r = runCli(["close", "0001-plain"], { cwd: tmp });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /no contracts — nothing declares a runtime surface/);
    assert.match(r.stdout, /closed/);
    const archive = path.join(tmp, ".doctrina", "changes", "archive");
    assert.ok(readdirSync(archive).some((n) => n.endsWith("0001-plain")));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("the gates action runs the runtime check, and `contract check` exits 1 on a broken declaration", () => {
  // The CI half of the same gate: the composite action the README tells
  // projects to use must carry the step, and the command that step runs must
  // exit non-zero on the case above — otherwise the job is green on a
  // declaration that does not hold.
  const action = readFileSync(path.resolve(here, "..", "..", "..", "action.yml"), "utf8");
  assert.match(action, /doctrina contract check/, "action.yml must run the runtime gate");
  assert.match(action, /\bcontract check\b/);

  const tmp = initedProject();
  try {
    wiringFixture(tmp, { exported: false });
    const broken = runCli(["contract", "check"], { cwd: tmp });
    assert.equal(broken.status, 1, broken.stdout + broken.stderr);
    assert.match(broken.stdout, /RT01/);

    wiringFixture(tmp, { exported: true });
    const fixed = runCli(["contract", "check"], { cwd: tmp });
    assert.equal(fixed.status, 0, fixed.stdout + fixed.stderr);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("the close self-reviews: a spec left still while its code moved is reported, and the close continues", () => {
  // Change 0041. The review is advisory: it must SAY that billing's code moved
  // without its spec, and the close must reach the end regardless — an
  // advisory step that could still move the result would be advisory in name
  // only.
  const tmp = initedProject();
  try {
    spawnSync("git", ["init", "-q", "."], { cwd: tmp });
    runCli(["spec", "new", "billing"], { cwd: tmp });
    writeFileSync(path.join(tmp, ".doctrina", "specs", "billing", "spec.md"),
      "# Spec — billing\n\n**Capability:** billing\n**Status:** active\n**Implementation:** implemented\n" +
      "**Realizes:** n/a — internal\n**Version:** 0.1.0\n\n## Purpose\n\nBilling.\n\n" +
      "## Acceptance criteria\n\n1. [inspected] proven — verified by `.doctrina/index.json`.\n");
    mkdirSync(path.join(tmp, "src", "billing"), { recursive: true });
    writeFileSync(path.join(tmp, "src", "billing", "invoice.js"), "// code moved, spec did not\n");
    runCli(["index", "rebuild"], { cwd: tmp });

    runCli(["change", "new", "0001-touch-code", "touch the billing code"], { cwd: tmp });
    completeChange(tmp, "0001-touch-code");
    const r = runCli(["close", "0001-touch-code"], { cwd: tmp });

    assert.match(r.stdout, /review \(advisory\)/, "the review must run as a named step");
    // Compare the numbered step headers, so the assertion survives the
    // sequence growing another step.
    const stepAt = (label) => r.stdout.search(new RegExp(`──── \\d+/\\d+ ${label}`));
    assert.ok(stepAt("review") >= 0 && stepAt("apply") >= 0, r.stdout);
    assert.ok(stepAt("review") < stepAt("apply"), "the review must run before the apply");
    assert.equal(r.status, 0, "an advisory review must not change the close's exit code");
    assert.match(r.stdout, /closed/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// A gate must be able to REPROVE. `validate` exits 0 on warnings by design —
// a warning is advice, and advice that blocks a commit stops being read — but
// that left the CI step which validates the shipped examples unable to say no:
// both examples drifted to warnings and the step reported green for weeks,
// with the EARS defect sitting in the example that teaches against it. The
// verdict is the caller's to ask for.
//
// The fixture is a freshly scaffolded spec: its placeholder acceptance
// criterion is a WARNING and nothing here is an error, which is exactly the
// shape the examples had rotted into.
function projectWithOneWarning() {
  const tmp = makeTempProject();
  runCli(["init", "--non-interactive", "--project-name", "Acme",
    "--project-description", "A fixture project"], { cwd: tmp });
  runCli(["spec", "new", "billing"], { cwd: tmp });
  return tmp;
}

test("--strict makes a warning fail validate, and changes nothing without it", () => {
  const tmp = projectWithOneWarning();
  try {
    const lenient = runCli(["validate"], { cwd: tmp });
    assert.match(lenient.stdout, /warn:/, "the fixture must actually produce a warning");
    assert.doesNotMatch(lenient.stdout, /error:/, "the fixture must produce NO error");
    assert.match(lenient.stdout, /^ok /m, "without --strict a warning still reads as ok");
    assert.equal(lenient.status, 0, "warnings must not fail the default run");

    const strict = runCli(["validate", "--strict"], { cwd: tmp });
    assert.equal(strict.status, 1, "--strict must fail on a warning");
    assert.match(strict.stdout, /^fail /m, "--strict must say fail, not ok");
    assert.match(strict.stdout, /--strict: warnings count against the exit code/,
      "a run with zero errors that fails must say why");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("--strict invents no failure: a tree with nothing to say still passes", () => {
  const tmp = makeTempProject();
  try {
    runCli(["init", "--non-interactive", "--project-name", "Acme",
      "--project-description", "A fixture project"], { cwd: tmp });
    const clean = runCli(["validate", "--strict"], { cwd: tmp });
    assert.doesNotMatch(clean.stdout, /warn:|error:/, clean.stdout);
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("--strict rides along with --json and is reported in the payload", () => {
  const tmp = projectWithOneWarning();
  try {
    const r = runCli(["validate", "--strict", "--json"], { cwd: tmp });
    const payload = JSON.parse(r.stdout);
    assert.equal(payload.strict, true, r.stdout);
    assert.ok(payload.warnings.length > 0, r.stdout);
    assert.equal(r.status, 1, "--json must carry the same verdict as the text output");

    const lenient = JSON.parse(runCli(["validate", "--json"], { cwd: tmp }).stdout);
    assert.equal(lenient.strict, false, "the payload must report the mode it ran in");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
