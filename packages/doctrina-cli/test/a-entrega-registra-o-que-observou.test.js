// @ts-check
// Change 0346 (dogfood round 7): the delivery's ## Observability was the
// one part of its record with no command — planners appended it with
// `cat >>`, against "do not edit the markdown by hand", while the Release
// boxes had `delivery tick --na`. `delivery observe` writes it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { observe } from "../src/lib/delivery.js";
import { recordAction } from "../src/lib/workspace-view.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("observe adds a line under ## Observability, keeps the comment, and records n/a with its reason", () => {
  const text = "# D\n\n## Release\n\n- [ ] x\n\n## Observability\n\n<!-- What was watched. -->\n";
  const a = observe(text, "Grafana checkout p95, 24h after the release: flat");
  assert.ok("text" in a);
  assert.match(a.text, /<!-- What was watched\. -->\n\n- Grafana checkout p95, 24h after the release: flat\n/);
  const b = observe(a.text, "local work, nothing deployed", { na: true });
  assert.ok("text" in b);
  assert.match(b.text, /- Grafana checkout p95, 24h after the release: flat\n- n\/a: local work, nothing deployed\n/);
  assert.match(String(/** @type {any} */ (observe(text, "  ")).error), /observe needs what was watched/);
  assert.match(String(/** @type {any} */ (observe(text, "", { na: true })).error), /--na needs the reason/);
});

test("through the CLI: delivery observe clears the Observability blocker, refuses text with --na, and a closed delivery", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0346-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    delete env.DOCTRINA_WORKSPACE;
    const ws = path.join(dir, "ws");
    const api = path.join(dir, "api");
    mkdirSync(ws, { recursive: true });
    mkdirSync(api, { recursive: true });
    const run = (/** @type {string[]} */ args, cwd = ws) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: api });
    assert.equal(run(["workspace", "init", ".", "--name", "loja", "--no-git"]).status, 0);
    assert.equal(run(["workspace", "add", api, "--about", "a api"]).status, 0);
    assert.equal(run(["delivery", "new", "cupom", "--story", "a coupon"]).status, 0);
    const id = "0001-cupom";
    const file = path.join(ws, "deliveries", id, "delivery.md");

    const before = run(["delivery", "check", id]);
    assert.match(before.stdout + before.stderr, /## Observability is empty — .*`doctrina delivery observe 0001-cupom "<what was watched>"`, or, with nothing deployed to watch, `--na "<reason>"`/);
    // What `next` says once the record is the last gap.
    const action = recordAction({ id }, "## Observability is empty — …");
    assert.equal(action.command, 'doctrina delivery observe 0001-cupom "<what was watched, the window, what it showed>"');

    const both = run(["delivery", "observe", id, "a dashboard", "--na", "local"]);
    assert.equal(both.status, 2);
    assert.match(both.stderr, /not both/);
    assert.equal(run(["delivery", "observe", id]).status, 2, "nothing to record");

    const ok = run(["delivery", "observe", "1", "checkout", "error", "rate,", "24h:", "flat"]);
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /recorded under ## Observability in 0001-cupom: checkout error rate, 24h: flat/);
    assert.match(ok.stdout, /next: doctrina delivery check 0001-cupom/);
    const na = run(["delivery", "observe", id, "--na", "local work, nothing deployed"]);
    assert.equal(na.status, 0, na.stderr);
    const text = readFileSync(file, "utf8");
    assert.match(text, /## Observability\n[\s\S]*- checkout error rate, 24h: flat\n- n\/a: local work, nothing deployed\n/);
    const after = run(["delivery", "check", id]);
    assert.doesNotMatch(after.stdout + after.stderr, /## Observability is empty/);

    // A closed delivery's record is history.
    run(["delivery", "tick", id, "--all", "--na", "local work"]);
    writeClosed(file);
    const closed = run(["delivery", "observe", id, "later"]);
    assert.equal(closed.status, 3);
    assert.match(closed.stderr, /is closed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** @param {string} file */
function writeClosed(file) {
  const t = readFileSync(file, "utf8").replace(/^- \*\*Status:\*\* open$/m, "- **Status:** closed");
  spawnSync(process.execPath, ["-e", `require("node:fs").writeFileSync(${JSON.stringify(file)}, ${JSON.stringify(t)})`]);
}
