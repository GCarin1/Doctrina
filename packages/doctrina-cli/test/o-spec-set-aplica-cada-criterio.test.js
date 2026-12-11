// @ts-check
// Change 0343 (dogfood round 7): `spec set` with two --criterion applied
// only the last; `--implementation auto` derived from the spec as it was
// before the call's own criteria, so it wrote "planned — no acceptance
// criterion is proven yet" above "set-criterion 1: verified"; a criterion
// naming its test without backticks was cited a second time; and a
// criterion moved without the header said nothing of it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("spec set applies every --criterion, derives auto after them, and quotes a bare path once", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0343-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    mkdirSync(path.join(dir, "test"), { recursive: true });
    writeFileSync(path.join(dir, "test", "a.test.js"), "// a\n");
    run(["spec", "new", "carrinho", "--purpose", "The cart.", "--requirement", "ubiquitous: The system shall total the cart.",
      "--criterion", "[unverified] the cart totals — verified by test/a.test.js", "--criterion", "[unverified] the cart rounds",
      "--realizes", "n/a — test", "--status", "active", "--implementation", "partial"]);
    const spec = path.join(dir, ".doctrina", "specs", "carrinho", "spec.md");

    // "verified by" without backticks is no citation: refused, named.
    const bare = run(["spec", "set", "carrinho", "--criterion", "1:verified"]);
    assert.equal(bare.status, 2);
    assert.match(bare.stderr, /its "verified by" names no path in backticks, which coverage does not read/);

    // A criterion moved alone: the header is named as behind.
    const one = run(["spec", "set", "carrinho", "--criterion", "1:verified:test/a.test.js"]);
    assert.equal(one.status, 0, one.stderr);
    assert.match(one.stdout, /criterion 1 cites test\/a\.test\.js \(quoted where it stood\)/);
    assert.match(readFileSync(spec, "utf8"), /^1\. \[verified\] the cart totals — verified by `test\/a\.test\.js`$/m, "quoted, not cited twice");
    // criterion 2 is still unverified: partial is what coverage supports, so no hint.
    assert.doesNotMatch(one.stdout, /hint: Implementation/);

    const r = run(["spec", "set", "carrinho", "--criterion", "2:verified:test/a.test.js", "--criterion", "1:verified", "--implementation", "auto"]);
    assert.equal(r.status, 0, r.stderr);
    const text = readFileSync(spec, "utf8");
    assert.match(text, /^2\. \[verified\] the cart rounds — verified by `test\/a\.test\.js`$/m, "the first --criterion applied");
    assert.match(text, /^\*\*Implementation:\*\* verified$/m, "auto read the criteria this call set");
    const order = r.stdout.split("\n").filter((l) => /·/.test(l)).map((l) => l.trim());
    assert.ok(order.findIndex((l) => /set Implementation/.test(l)) > order.findIndex((l) => /set-criterion 2/.test(l)), order.join(" | "));
    assert.doesNotMatch(r.stdout, /no acceptance criterion is proven yet/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("spec set names an Implementation a criterion left behind", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0343b-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    mkdirSync(path.join(dir, "test"), { recursive: true });
    writeFileSync(path.join(dir, "test", "a.test.js"), "// a\n");
    run(["spec", "new", "carrinho", "--purpose", "The cart.", "--requirement", "ubiquitous: The system shall total the cart.",
      "--criterion", "[unverified] the cart totals", "--realizes", "n/a — test", "--status", "active", "--implementation", "partial"]);
    const r = run(["spec", "set", "carrinho", "--criterion", "1:verified:test/a.test.js"]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /hint: Implementation says "partial", and coverage now supports "verified" — `doctrina spec set carrinho --implementation auto`/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
