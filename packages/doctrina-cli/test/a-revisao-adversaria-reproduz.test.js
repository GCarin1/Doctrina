// @ts-check
// Change 0372 (plan item 5.1): a reviewer's finding counts only with a
// reproduction. `review --change <id> --adversarial` briefs a read-only
// reviewer in fixed categories; each finding in findings.md carries a Repro
// command; the close runs them and a failing one — a confirmed defect —
// stops it. A finding without a Repro is an opinion. The review is
// mandatory only for a change on a Risk: high capability.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { CATEGORIES, parseFindings, missingReviewRefusal } from "../src/lib/adversarial-review.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "advrev-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["verify", "--init"]);
  run(["spec", "new", "auth"]);
  run(["work", "--capability", "auth", "harden login", "--id", "0001-login", "--quiet"]);
  const ch = path.join(dir, ".doctrina", "changes", "0001-login");
  run(["change", "delta", "0001-login", "auth", "--requirement", "event: When a login fails five times, the system shall lock the account."]);
  writeFileSync(path.join(ch, "tasks.md"), '# Tasks\n\n- [x] lock after five failures\n  Files: src/auth.js\n');
  return { dir, run, ch };
}

const findings = (/** @type {string[]} */ items) =>
  `# Findings — 0001-login\n\n- **Reviewer:** another model\n\n## Findings\n\n${items.join("\n")}\n`;

test("a finding is parsed with its category and Repro; one without either is an opinion", () => {
  assert.deepEqual(Object.keys(CATEGORIES), ["error-path", "unproven-criterion", "edge-case", "contract-break", "security"]);
  const f = parseFindings(findings([
    "- edge-case: an empty password locks at once — Repro: `node -e \"process.exit(1)\"`",
    "- style: names are long — Repro: `true`",
    "- security: the lock can be reset by anyone",
    "- none",
  ]));
  assert.equal(f.reviewer, "another model");
  assert.equal(f.findings.length, 3);
  assert.equal(f.findings[0].category, "edge-case");
  assert.equal(f.findings[0].claim, "an empty password locks at once");
  assert.equal(f.findings[0].repro, 'node -e "process.exit(1)"');
  assert.deepEqual(f.findings[0].errors, []);
  assert.match(f.findings[1].errors[0], /category must be one of/);
  assert.match(f.findings[2].errors[0], /without a reproduction is an opinion/);
});

test("--adversarial prints the brief; a confirmed reproduction stops the close with nothing written", () => {
  const p = project();
  try {
    const brief = p.run(["review", "--change", "0001-login", "--adversarial"]);
    assert.equal(brief.status, 0);
    assert.match(brief.stdout, /DIFFERENT model/);
    for (const k of Object.keys(CATEGORIES)) assert.match(brief.stdout, new RegExp(`- ${k}:`));
    assert.equal(p.run(["review", "--adversarial"]).status, 2, "needs --change");

    // Normal risk, no review: optional.
    assert.equal(missingReviewRefusal(p.dir, p.ch, "0001-login"), null);

    writeFileSync(path.join(p.ch, "findings.md"), findings([
      "- edge-case: an empty password locks at once — Repro: `node -e \"process.exit(1)\"`",
      "- security: the lock can be reset by anyone",
    ]));
    const rf = p.run(["review", "--change", "0001-login", "--findings"]);
    assert.equal(rf.status, 1);
    assert.match(rf.stdout, /✗ confirmed edge-case: an empty password locks at once/);
    assert.match(rf.stdout, /! opinion the lock can be reset by anyone/);
    assert.match(p.run(["change", "check", "0001-login"]).stdout, /the close runs the review's 1 reproduction/);

    const close = p.run(["close", "0001-login"]);
    assert.equal(close.status, 1);
    assert.match(close.stderr, /close stopped before applying anything — the review's reproduction fails/);
    assert.match(close.stderr, /edge-case: an empty password locks at once/);

    // Fixed: the Repro passes and is no longer a gate.
    writeFileSync(path.join(p.ch, "findings.md"), findings([
      "- edge-case: an empty password locks at once — Repro: `node -e \"process.exit(0)\"`",
    ]));
    const rf2 = p.run(["review", "--change", "0001-login", "--findings"]);
    assert.equal(rf2.status, 0);
    assert.match(rf2.stdout, /✓ not reproduced edge-case/);
    p.run(["change", "fill", "0001-login", "--what", "Lock the account after five failed logins."]);
    const close2 = p.run(["close", "0001-login"]);
    assert.doesNotMatch(close2.stderr, /review's reproduction/);
    assert.match(close2.stdout, /the review's 1 reproduction no longer reproduce/);
    // The close's own conformance review still runs (a local named \`review\`
    // once shadowed the review command inside the close).
    assert.doesNotMatch(close2.stdout + close2.stderr, /is not a function/);
    assert.match(close2.stdout, /──── 3\/13 review \(advisory\)\nReview — working-tree changes · change 0001-login/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("on a Risk: high capability the review is mandatory", () => {
  const p = project();
  try {
    p.run(["spec", "set", "auth", "--risk", "high"]);
    assert.match(missingReviewRefusal(p.dir, p.ch, "0001-login") ?? "", /has no adversarial review/);
    assert.match(p.run(["change", "check", "0001-login"]).stdout, /✗ \[review\] 0001-login touches a high-risk capability \(auth\) and has no adversarial review/);
    assert.equal(p.run(["review", "--change", "0001-login", "--findings"]).status, 1);
    assert.match(p.run(["review", "--change", "0001-login", "--adversarial"]).stdout, /mandatory: it touches auth/);
    writeFileSync(path.join(p.ch, "findings.md"), findings(["- none"]));
    assert.equal(missingReviewRefusal(p.dir, p.ch, "0001-login"), null);
    assert.match(p.run(["review", "--change", "0001-login", "--findings"]).stdout, /recorded no finding/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
