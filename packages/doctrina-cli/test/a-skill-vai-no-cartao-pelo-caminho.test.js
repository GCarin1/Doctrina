// @ts-check
// Change 0374 (plan item 5.3): a skill an agent must remember to load is a
// skill it forgets. A skill declares `paths:`; the task card whose Files
// touch them carries it — whole while the card's budget has room, as a
// pointer when not. A preset records its version and origin, and doctor
// names a newer version at the origin.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { skillPaths, skillsForFiles } from "../src/lib/skill-paths.js";
import { compareVersions, presetFreshness, recordedPreset } from "../src/lib/preset.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "skillpath-"));
  const run = (/** @type {string[]} */ args, cwd = dir) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  return { dir, run };
}

const skill = (/** @type {string} */ name, /** @type {string} */ paths, /** @type {string} */ body) =>
  `---\nname: ${name}\ndescription: How to change ${name}.\nwhen: The task edits ${name} files.\npaths: ${paths}\n---\n\n# Skill — ${name}\n\n${body}\n`;

test("a skill's paths select it for the files a card names", () => {
  assert.deepEqual(skillPaths(skill("api", "`src/api/**`, docs/api.md", "x")), ["src/api/**", "docs/api.md"]);
  assert.deepEqual(skillPaths("---\nname: x\n---\n"), []);
  const p = project();
  try {
    mkdirSync(path.join(p.dir, ".doctrina", "skills"), { recursive: true });
    writeFileSync(path.join(p.dir, ".doctrina", "skills", "api.md"), skill("api", "src/api/**", "Validate every input."));
    writeFileSync(path.join(p.dir, ".doctrina", "skills", "ui.md"), skill("ui", "src/ui/", "Use the design tokens."));
    const got = skillsForFiles(p.dir, ["src/api/users.js", "README.md"]);
    assert.deepEqual(got.map((s) => [s.name, s.matched]), [["api", ["src/api/users.js"]]]);
    assert.deepEqual(skillsForFiles(p.dir, ["src/ui/button.js"]).map((s) => s.name), ["ui"]);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("the card carries a matching skill whole, and a pointer when the budget has no room", () => {
  const p = project();
  try {
    p.run(["spec", "new", "users"]);
    p.run(["work", "--capability", "users", "validate signup", "--id", "0001-signup", "--quiet"]);
    const ch = path.join(p.dir, ".doctrina", "changes", "0001-signup");
    writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [ ] validate the e-mail on signup\n  Files: src/api/users.js\n  Verify: node -e \"process.exit(0)\"\n");
    mkdirSync(path.join(p.dir, ".doctrina", "skills"), { recursive: true });
    writeFileSync(path.join(p.dir, ".doctrina", "skills", "api.md"), skill("api", "src/api/**", "Validate every input at the boundary and return 422."));
    writeFileSync(path.join(p.dir, ".doctrina", "skills", "big.md"), skill("big", "src/**", "word ".repeat(9000)));
    writeFileSync(path.join(p.dir, ".doctrina", "skills", "ui.md"), skill("ui", "src/ui/**", "Use the design tokens."));
    const card = p.run(["change", "card", "0001-signup"]).stdout;
    assert.match(card, /## Skills for these files/);
    assert.match(card, /### api \(`\.doctrina\/skills\/api\.md`, for src\/api\/users\.js\)/);
    assert.match(card, /return 422/);
    assert.match(card, /- big — How to change big\. Read `\.doctrina\/skills\/big\.md` before editing src\/api\/users\.js \(left out of the card: over its budget\)/);
    assert.doesNotMatch(card, /design tokens/, "a skill for other paths stays out");
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("a preset records its version and origin, and doctor names a newer one", () => {
  const p = project();
  const presetDir = mkdtempSync(path.join(os.tmpdir(), "preset-"));
  try {
    assert.equal(compareVersions("1.10.0", "1.9.3"), 1);
    assert.equal(compareVersions("2.0", "2.0.0"), 0);
    writeFileSync(path.join(presetDir, "preset.json"), JSON.stringify({ name: "acme", version: "1.0.0", config: { language: "en" } }));
    assert.equal(p.run(["upgrade", "--preset", presetDir, "--write"]).status, 0);
    const rec = recordedPreset(p.dir);
    assert.equal(rec?.name, "acme");
    assert.equal(rec?.version, "1.0.0");
    assert.equal(path.resolve(p.dir, rec?.origin ?? ""), presetDir);
    assert.equal(presetFreshness(p.dir).state, "current");
    assert.match(p.run(["doctor"]).stdout, /preset acme 1\.0\.0 — current/);

    writeFileSync(path.join(presetDir, "preset.json"), JSON.stringify({ name: "acme", version: "1.1.0", config: { language: "en" } }));
    assert.equal(presetFreshness(p.dir).state, "newer");
    const doc = p.run(["doctor"]).stdout;
    assert.match(doc, /preset acme 1\.0\.0 — 1\.1\.0 is at /);
    assert.match(doc, /doctrina upgrade --preset .* --write/);
    p.run(["upgrade", "--preset", presetDir, "--write"]);
    assert.equal(recordedPreset(p.dir)?.version, "1.1.0");

    writeFileSync(path.join(presetDir, "preset.json"), JSON.stringify({ name: "acme", version: "one" }));
    const bad = p.run(["upgrade", "--preset", presetDir]);
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /"version" must be a version like "1\.4\.0"/);
    // A name recorded before 0374 is read as a preset without a version.
    const cfgPath = path.join(p.dir, ".doctrina", "config.json");
    writeFileSync(cfgPath, JSON.stringify({ ...JSON.parse(readFileSync(cfgPath, "utf8")), preset: "acme" }));
    assert.deepEqual(recordedPreset(p.dir), { name: "acme", version: null, origin: null });
  } finally {
    rmSync(p.dir, { recursive: true, force: true });
    rmSync(presetDir, { recursive: true, force: true });
  }
});
