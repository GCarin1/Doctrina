// @ts-check
// Change 0311 (field report P5, P14, P17, P30): `replace-requirement` names
// its target by number, and a miscount overwrote the OpenAPI requirement in
// silence. A replace now prints what it takes out, and warns when the new
// text shares almost no words with it. `append-header` adds to a header
// instead of rewriting a paragraph, `set-header` in a delta creates a header
// the spec never had, and `cite-criterion` marks a criterion proven without
// retyping it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { applyOps, extractOps } from "../src/lib/spec-ops.js";
import { suspiciousSwaps } from "../src/lib/delta-advice.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const SPEC = `# Spec — api

**Capability:** api
**Status:** active
**Implementation:** implemented — routes since 0.1
**Version:** 0.1.0

## Requirements (EARS)

### Ubiquitous

- The system shall serve the OpenAPI document at /api/v1/openapi.json.
- The system shall serve the routes /health and /events.

## Acceptance criteria

1. [unverified] the OpenAPI document validates
2. [unverified] /health answers 200
`;

test("a replace reports what it took out; a swap with nothing in common is flagged, a rewrite is not", () => {
  const swap = applyOps(SPEC, extractOps("```ops\nreplace-requirement ubiquitous 1: The system shall serve the routes /health, /events and /alerts.\n```\n"));
  assert.deepEqual(swap.errors, []);
  assert.equal(swap.replaced[0].old, "The system shall serve the OpenAPI document at /api/v1/openapi.json.");
  assert.equal(suspiciousSwaps(swap.replaced).length, 1, "the OpenAPI requirement swapped for the routes one");
  const rewrite = applyOps(SPEC, extractOps("```ops\nreplace-requirement ubiquitous 2: The system shall serve the routes /health, /events and /alerts.\n```\n"));
  assert.deepEqual(suspiciousSwaps(rewrite.replaced), [], "the routes requirement, grown by one route");
});

test("append-header, set-header creating a header, and cite-criterion", () => {
  const r = applyOps(SPEC, extractOps([
    "```ops",
    "append-header Implementation: alerts since 0.4 (`src/alerts.rs`)",
    "set-header Source: `src/api/**`",
    "cite-criterion 2: test/health.test.js",
    "```", ""].join("\n")));
  assert.deepEqual(r.errors, []);
  assert.match(r.text, /^\*\*Implementation:\*\* implemented — routes since 0\.1; alerts since 0\.4 \(`src\/alerts\.rs`\)$/m);
  assert.match(r.text, /^\*\*Implementation:\*\*.*\n\*\*Version:\*\* 0\.1\.0\n\*\*Source:\*\* `src\/api\/\*\*`$/m, "added at the end of the header block");
  assert.match(r.text, /^2\. \[verified\] \/health answers 200 — verified by `test\/health\.test\.js`$/m);
});

test("change delta prints the replaced line and the swap warning before anything lands", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0311-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "loja"]);
    run(["spec", "new", "api"]);
    writeFileSync(path.join(dir, ".doctrina", "specs", "api", "spec.md"), SPEC.replace("**Version:** 0.1.0", "**Realizes:** n/a — test\n**Last updated:** 2026-12-01\n**Version:** 0.1.0"));
    run(["index", "rebuild"]);
    run(["work", "alerts route", "--id", "0001-alerts", "--capability", "api", "--quiet"]);
    const d = run(["change", "delta", "0001-alerts", "api",
      "--replace-requirement", "ubiquitous 1: The system shall serve the routes /health, /events and /alerts.",
      "--cite-criterion", "1: test/openapi.test.js", "--append-header", "Implementation: alerts since 0.4"]);
    assert.equal(d.status, 0, d.stdout + d.stderr);
    assert.match(d.stdout, /replace-requirement ubiquitous 1 replaces: "The system shall serve the OpenAPI document at \/api\/v1\/openapi\.json\."/);
    assert.match(d.stdout, /replace-requirement ubiquitous 1 takes out "The system shall serve the OpenAPI.*" — they share almost no words; check that ubiquitous 1 is the line you mean/);
    const delta = readFileSync(path.join(dir, ".doctrina", "changes", "0001-alerts", "specs", "api", "delta.md"), "utf8");
    assert.match(delta, /cite-criterion 1: test\/openapi\.test\.js/);
    assert.match(delta, /append-header Implementation: alerts since 0\.4/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Change 0318, field report P40: append-header joined Source with "; " and
// the globs read the pair as one glob.
test("append-header joins a list header with a comma, skips an item it holds, and replaces n/a", async () => {
  const { appendHeader } = await import("../src/lib/spec-ops.js");
  const { parseSourceGlobs, parseDependsOn } = await import("../src/lib/scan.js");
  const spec = "# Spec\n\n**Status:** active\n**Source:** `src/a/**`\n**Depends on:** n/a — standalone\n**Implementation:** implemented — the agent\n\n## Purpose\n";
  const src = /** @type {{ text: string }} */ (appendHeader(spec, "Source", "`src/b/**`"));
  assert.match(src.text, /^\*\*Source:\*\* `src\/a\/\*\*`, `src\/b\/\*\*`$/m);
  assert.deepEqual(parseSourceGlobs(src.text), ["src/a/**", "src/b/**"]);
  const again = /** @type {{ text: string, summary: string }} */ (appendHeader(src.text, "Source", "src/b/**"));
  assert.equal(again.text, src.text, "an item already listed is not added twice");
  assert.match(again.summary, /already listed/);
  const dep = /** @type {{ text: string }} */ (appendHeader(spec, "Depends on", "auth"));
  assert.deepEqual(parseDependsOn(dep.text), ["auth"], "n/a is replaced, not appended to");
  const impl = /** @type {{ text: string }} */ (appendHeader(spec, "Implementation", "and the audit log"));
  assert.match(impl.text, /^\*\*Implementation:\*\* implemented — the agent; and the audit log$/m, "a prose header still joins with a semicolon");
});
