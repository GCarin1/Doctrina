// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { attack, openMaterialFindings, readFindings, recordFindings, waiveFinding } from "../src/lib/adversary.js";
import { vagueTerms } from "../src/lib/clarity.js";
import { parseSkillScore, skillEvalSuite, SKILL_MIN_SCORE } from "../src/lib/skill-gate.js";

// THE ADVERSARY BLOCKS THE CLOSE (change 0202).
//
// A change is attacked by fixed categories before it closes; a material
// finding blocks it until fixed or waived by a human. A skill earns its
// place through a scored gate. A verify check that never returns is a HANG,
// not a wait without end.

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");

function runCli(args, cwd) {
  return spawnSync(process.execPath, [cliEntry, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" },
  });
}

const ID = "0001-export";

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-adv-"));
  assert.equal(runCli(["init", "--non-interactive", "--project-name", "Acme"], dir).status, 0);
  assert.equal(runCli(["change", "new", ID, "Export"], dir).status, 0);
  return dir;
}
const changeDir = (dir) => path.join(dir, ".doctrina", "changes", ID);

function delta(dir, cap, ops) {
  const d = path.join(changeDir(dir), "specs", cap);
  mkdirSync(d, { recursive: true });
  writeFileSync(path.join(d, "delta.md"), `# Spec Delta — capability: ${cap}\n\n**Operation:** MODIFIED\n\n---\n\n\`\`\`ops\n${ops.join("\n")}\n\`\`\`\n`);
}

test("vague terms are named, once each", () => {
  assert.deepEqual(vagueTerms("The system might be fast, and fast enough."), ["might", "fast"]);
  assert.deepEqual(vagueTerms("When a file is written, the system shall log its path."), []);
});

test("the adversary finds unproven criteria, EARS breaks, vague words and a disagreeing Affects line", () => {
  const dir = project();
  try {
    delta(dir, "export", [
      "append-requirement event: The system might export fast.",
      "append-criterion [verified] exports a file — verified by `test/missing.test.js`",
      "append-criterion [unverified] exports a second file",
    ]);
    const found = attack(dir, changeDir(dir));
    const cats = found.map((f) => f.category);
    assert.ok(cats.includes("ears-shape"));
    assert.ok(cats.includes("vague-requirement"));
    assert.ok(cats.includes("affects-mismatch"));
    assert.equal(cats.filter((c) => c === "unproven-criterion").length, 2, "a missing path and a missing citation both count");
    assert.equal(found.find((f) => f.category === "vague-requirement")?.severity, "minor");
    assert.equal(found.find((f) => f.category === "ears-shape")?.severity, "material");
    // A path BEFORE "verified by" describes the scenario, not the proof.
    delta(dir, "core", ["append-criterion [verified] a loose `fixtures/legacy.md` draws a warning — verified by `AGENTS.md`"]);
    assert.ok(!attack(dir, changeDir(dir)).some((f) => f.where.includes("/core/") && f.category === "unproven-criterion"));
    rmSync(path.join(changeDir(dir), "specs", "core"), { recursive: true, force: true });
    // Fingerprints are stable: the same artifacts give the same ids.
    assert.deepEqual(attack(dir, changeDir(dir)).map((f) => f.id), found.map((f) => f.id));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an open question and an empty Verification section are material", () => {
  const dir = project();
  try {
    const p = path.join(changeDir(dir), "proposal.md");
    let text = readFileSync(p, "utf8");
    text = text.replace(/- \[ \][^\n]*\n/g, "") + "\nShould the export be zipped?\n";
    writeFileSync(p, text);
    const cats = attack(dir, changeDir(dir)).map((f) => f.category);
    assert.ok(cats.includes("open-question"));
    assert.ok(cats.includes("no-verification"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("review --adversary records findings, exits 1 on a material one, and the close's governance gate refuses it", () => {
  const dir = project();
  try {
    delta(dir, "export", ["append-criterion [verified] exports — verified by `test/missing.test.js`"]);
    const r = runCli(["review", "--adversary", ID], dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /unproven-criterion/);
    assert.ok(existsSync(path.join(changeDir(dir), "findings.json")));
    const check = runCli(["change", "check", ID], dir);
    assert.match(check.stdout + check.stderr, /\[governance\] adversary finding A-[0-9a-f]{8} \(unproven-criterion\)/);
    assert.equal(runCli(["review", "--adversary", "../x"], dir).status, 2);
    assert.equal(runCli(["review", "--adversary", "0009-nope"], dir).status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a waiver is a human act with a reason, and it survives a re-run", () => {
  const dir = project();
  try {
    delta(dir, "export", ["append-criterion [verified] exports — verified by `test/missing.test.js`"]);
    runCli(["review", "--adversary", ID], dir);
    const [f] = openMaterialFindings(changeDir(dir));
    assert.ok(f);
    assert.equal(runCli(["change", "waive", ID, f.id], dir).status, 2, "no --reason is a usage error");
    assert.equal(runCli(["change", "waive", ID, f.id, "--reason", "proven by hand"], dir).status, 3, "off a terminal without --confirm");
    assert.equal(runCli(["change", "waive", ID, "A-00000000", "--reason", "x", "--confirm", ID], dir).status, 2);
    assert.equal(runCli(["change", "waive", ID, f.id, "--reason", "proven by hand", "--confirm", ID], dir).status, 0);
    const again = runCli(["review", "--adversary", ID], dir);
    const rec = readFindings(changeDir(dir));
    assert.equal(rec.waived[f.id]?.reason, "proven by hand");
    assert.equal(openMaterialFindings(changeDir(dir)).some((x) => x.id === f.id), false);
    assert.match(again.stdout, /waived/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a waiver of a finding that no longer exists is dropped on the next record", () => {
  const dir = project();
  try {
    const cd = changeDir(dir);
    const f = { id: "A-deadbeef", category: "open-question", severity: "material", where: "x", message: "m" };
    recordFindings(cd, [f], "2026-01-01");
    assert.ok(waiveFinding(cd, f.id, "why", "2026-01-02"));
    assert.equal(readFindings(cd).generated, "2026-01-01", "a waiver keeps the record's date");
    recordFindings(cd, [], "2026-01-03");
    assert.deepEqual(readFindings(cd).waived, {});
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the Skill Gate scores six axes, refuses below the floor, and scaffolds a three-case suite", () => {
  assert.equal(parseSkillScore("2,2,1,2,1,1").total, 9);
  assert.ok(parseSkillScore("2,2,1").error);
  assert.ok(parseSkillScore("3,2,1,2,1,1").error);
  assert.equal(SKILL_MIN_SCORE, 8);
  const suite = skillEvalSuite("deploy", "guard");
  assert.equal(suite.kind, "agent");
  assert.deepEqual(suite.cases.map((c) => c.type), ["positive", "negative", "attack"]);

  const dir = project();
  try {
    const low = runCli(["skill", "new", "tiny", "--score", "1,1,1,1,1,1"], dir);
    assert.equal(low.status, 1);
    assert.match(low.stderr, /below the Skill Gate floor of 8/);
    assert.equal(existsSync(path.join(dir, ".doctrina", "skills", "tiny.md")), false);
    assert.equal(runCli(["skill", "new", "tiny", "--score", "1,1,1,1,1,1", "--force"], dir).status, 0);
    assert.match(readFileSync(path.join(dir, ".doctrina", "skills", "tiny.md"), "utf8"), /^gate: 6\/12 .*forced$/m);

    const ok = runCli(["skill", "new", "deploy-steps", "--score", "2,2,2,1,1,1", "--nature", "procedure"], dir);
    assert.equal(ok.status, 0, ok.stderr);
    const body = readFileSync(path.join(dir, ".doctrina", "skills", "deploy-steps.md"), "utf8");
    assert.match(body, /^nature: procedure$/m);
    const suitePath = path.join(dir, ".doctrina", "evals", "skill-deploy-steps.json");
    assert.equal(JSON.parse(readFileSync(suitePath, "utf8")).cases.length, 3);
    // The scaffolded suite is well-formed: a bare eval skips it (no agent), it does not reject it.
    const ev = runCli(["eval"], dir);
    assert.equal(ev.status, 0, ev.stdout + ev.stderr);
    assert.equal(runCli(["validate"], dir).status, 0);

    assert.equal(runCli(["skill", "new", "x", "--nature", "poem"], dir).status, 2);
    assert.equal(runCli(["skill", "new", "y", "--lesson", "--domain", "core", "--score", "2,2,2,2,2,2"], dir).status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a verify check past its timeout is killed and reported HANG; --line prints one line per check", () => {
  const dir = project();
  try {
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [
      { name: "quick", run: `node -e "process.stdout.write('noise')"` },
      { name: "stuck", run: `node -e "setTimeout(() => {}, 60000)"`, timeout: 1 },
    ] }));
    const started = Date.now();
    const r = runCli(["verify", "--line"], dir);
    assert.ok(Date.now() - started < 30000, "the hung check did not hold the gate open");
    assert.equal(r.status, 1);
    const lines = r.stdout.trim().split(/\r?\n/);
    assert.match(lines[0], /^PASS\s+quick/);
    assert.match(lines[1], /^HANG\s+stuck — killed after 1s/);
    assert.match(lines[2], /^HANG\s+verify — 1\/2; hung: stuck/);
    assert.doesNotMatch(r.stdout, /noise/, "--line withholds the checks' own output");

    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "bad", run: "x", timeout: "10" }] }));
    assert.equal(runCli(["verify"], dir).status, 2, "a timeout that is not a positive number is refused at config time");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
