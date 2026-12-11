// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

// A LESSON SITS BELOW A DECISION (change 0201).
//
// A lesson is one rule learned from one failure, attached to the capability
// it bites. It is counted each time it matters, proposed for promotion when
// it keeps mattering, and refused when it claims to outrank an ADR.

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");

function runCli(args, cwd) {
  return spawnSync(process.execPath, [cliEntry, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" },
  });
}

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-lesson-"));
  assert.equal(runCli(["init", "--non-interactive", "--project-name", "Acme"], dir).status, 0);
  assert.equal(runCli(["spec", "new", "billing"], dir).status, 0);
  return dir;
}

const skillPath = (dir, name) => path.join(dir, ".doctrina", "skills", `${name}.md`);

function writeRule(dir, name, rule) {
  const p = skillPath(dir, name);
  writeFileSync(p, readFileSync(p, "utf8")
    .replace("<the rule in one sentence, as the agent must apply it>", rule)
    .replace("<!-- One sentence, imperative, checkable. -->", rule));
}

test("a lesson is a skill with a kind and a domain, and needs both flags", () => {
  const dir = project();
  try {
    assert.equal(runCli(["skill", "new", "no-jq", "--lesson"], dir).status, 2);
    assert.equal(runCli(["skill", "new", "no-jq", "--domain", "billing"], dir).status, 2);
    const r = runCli(["skill", "new", "no-jq", "--lesson", "--domain", "billing"], dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const text = readFileSync(skillPath(dir, "no-jq"), "utf8");
    assert.match(text, /^kind: lesson$/m);
    assert.match(text, /^domain: billing$/m);
    assert.match(text, /^reinforced: 0$/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("reinforcing counts, and the audit proposes promotion, merge and retirement", () => {
  const dir = project();
  try {
    for (const n of ["no-jq", "jq-missing", "round-late", "old-news"]) {
      assert.equal(runCli(["skill", "new", n, "--lesson", "--domain", "billing"], dir).status, 0);
    }
    writeRule(dir, "no-jq", "Parse invoice JSON with node because the runner has no jq");
    writeRule(dir, "jq-missing", "The runner has no jq so parse invoice JSON with node");
    writeRule(dir, "round-late", "Round invoice totals only after summing every line");
    writeRule(dir, "old-news", "Totals were once cached");
    const old = skillPath(dir, "old-news");
    writeFileSync(old, readFileSync(old, "utf8").replace(/last_reinforced: .*/, "last_reinforced: 2000-01-01"));

    for (let i = 0; i < 3; i++) assert.equal(runCli(["skill", "reinforce", "round-late"], dir).status, 0);
    const third = readFileSync(skillPath(dir, "round-late"), "utf8");
    assert.match(third, /^reinforced: 3$/m);

    assert.equal(runCli(["skill", "reinforce", "nope"], dir).status, 2);
    assert.equal(runCli(["skill", "new", "plain"], dir).status, 0);
    assert.equal(runCli(["skill", "reinforce", "plain"], dir).status, 2, "a plain skill is not a lesson");

    const r = runCli(["skill", "audit"], dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const [promote, rest] = r.stdout.split("  Merge");
    const [merge, stale] = rest.split("  Stale");
    assert.match(promote, /round-late\s+3×/);
    assert.match(merge, /no-jq \+ jq-missing|jq-missing \+ no-jq/);
    assert.match(stale, /old-news\s+last 2000-01-01/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("validate refuses a lesson that overrides a decision, and warns past the domain cap", () => {
  const dir = project();
  try {
    assert.equal(runCli(["skill", "new", "a", "--lesson", "--domain", "billing"], dir).status, 0);
    assert.equal(runCli(["skill", "new", "b", "--lesson", "--domain", "billing"], dir).status, 0);
    writeFileSync(path.join(dir, ".doctrina", "config.json"), JSON.stringify({ lesson_cap: 1 }));
    const capped = runCli(["validate"], dir);
    assert.match(capped.stdout + capped.stderr, /domain "billing" holds 2 lessons \(cap 1\)/);

    const a = skillPath(dir, "a");
    writeFileSync(a, readFileSync(a, "utf8").replace("kind: lesson", "kind: lesson\noverrides: ADR 0001"));
    const r = runCli(["validate"], dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /a lesson cannot override "ADR 0001"/);

    writeFileSync(path.join(dir, ".doctrina", "config.json"), JSON.stringify({ lessons: "yes" }));
    assert.match(runCli(["validate"], dir).stdout + runCli(["validate"], dir).stderr, /lessons must be true or false/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("lessons reach a task pack only when the project opts in", () => {
  const dir = project();
  try {
    assert.equal(runCli(["change", "new", "0001-x", "X"], dir).status, 0);
    const proposal = path.join(dir, ".doctrina", "changes", "0001-x", "proposal.md");
    writeFileSync(proposal, readFileSync(proposal, "utf8").replace(/- \*\*Affects specs:\*\*.*/, "- **Affects specs:** billing"));
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-x", "tasks.md"), "# Tasks\n\n- [ ] T1 Sum the invoice\n");
    assert.equal(runCli(["skill", "new", "round-late", "--lesson", "--domain", "billing"], dir).status, 0);
    writeRule(dir, "round-late", "Round invoice totals only after summing every line");

    assert.doesNotMatch(runCli(["context", "--task", "0001-x#T1"], dir).stdout, /lesson round-late/);
    writeFileSync(path.join(dir, ".doctrina", "config.json"), JSON.stringify({ lessons: true }));
    const r = runCli(["context", "--task", "0001-x#T1"], dir);
    assert.match(r.stdout, /\[anti-pattern\] lesson round-late\nRound invoice totals only after summing/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the standing rules print the authority chain, decisions first and the session last", () => {
  const dir = project();
  try {
    const r = runCli(["prime", "--rules"], dir);
    assert.equal(r.status, 0);
    const chain = r.stdout.slice(r.stdout.indexOf("Authority"));
    assert.match(chain, /1\. accepted ADRs/);
    assert.ok(chain.indexOf("capability specs") < chain.indexOf("skills and lessons"));
    assert.match(chain, /7\. the session/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a light decision has three sections and is still a numbered ADR", () => {
  const dir = project();
  try {
    const r = runCli(["decision", "new", "Use cents for money", "--light"], dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const dirAdr = path.join(dir, ".doctrina", "decisions");
    const file = readdirSync(dirAdr).find((f) => f.endsWith("use-cents-for-money.md"));
    assert.ok(file);
    const text = readFileSync(path.join(dirAdr, /** @type {string} */ (file)), "utf8");
    assert.match(text, /^# ADR \d{4} — Use cents for money$/m);
    assert.match(text, /## Context[\s\S]*## Decision[\s\S]*## Consequences/);
    assert.doesNotMatch(text, /Alternatives considered/);
    assert.equal(runCli(["validate"], dir).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
