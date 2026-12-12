// @ts-check
// Change 0305: the round-5 dogfood's findings. The workspace's AGENTS.md
// said "pending" for a repository that had converted its intake; agents
// deleted the RANKED GUESS comment by hand although `change delta` removes
// it; the delta advice did not say it was advice; and the docs gate said
// "commands: verify" without saying where the change named it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { signalSites } from "../src/lib/docs-impact.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function sandbox() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0305-"));
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  const run = (/** @type {string[]} */ args, cwd = dir) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
  return { dir, run };
}

test("a repository converting its intake updates the workspace's AGENTS.md to ready", () => {
  const { dir, run } = sandbox();
  try {
    const api = path.join(dir, "api");
    mkdirSync(path.join(api, "src"), { recursive: true });
    spawnSync("git", ["init", "-q"], { cwd: api });
    writeFileSync(path.join(api, "src", "carrinho.js"), "export const total = (itens) => itens.reduce((a, b) => a + b, 0);\n");
    writeFileSync(path.join(api, "package.json"), JSON.stringify({ name: "api" }));
    const ws = path.join(dir, "ws");
    mkdirSync(ws);
    spawnSync("git", ["init", "-q"], { cwd: ws });
    assert.equal(run(["workspace", "init", ".", "--name", "loja"], ws).status, 0);
    const add = run(["workspace", "add", "../api", "--role", "back", "--about", "API"], ws);
    assert.equal(add.status, 0, add.stdout + add.stderr);
    assert.match(readFileSync(path.join(ws, "AGENTS.md"), "utf8"), /api[^\n]*pending/);
    assert.equal(run(["intake", "--from-code"], api).status, 0);
    run(["spec", "new", "carrinho"], api);
    const spec = path.join(api, ".doctrina", "specs", "carrinho", "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8").replace("1. [unverified] <observable signal>", "1. [unverified] an empty cart totals 0"));
    const product = path.join(api, ".doctrina", "product.md");
    writeFileSync(product, readFileSync(product, "utf8").replace(/## Vision\n/, "## Vision\n\nThe shop's API.\n"));
    run(["index", "rebuild"], api);
    const conv = run(["intake", "--converted"], api);
    assert.equal(conv.status, 0, conv.stdout + conv.stderr);
    assert.match(conv.stdout, /now says? this project is ready/);
    const table = readFileSync(path.join(ws, "AGENTS.md"), "utf8");
    assert.match(table, /api[^\n]*ready/);
    assert.doesNotMatch(table, /api[^\n]*pending/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the RANKED GUESS comment says change delta removes it, and the delta advice says it is advice", () => {
  const { dir, run } = sandbox();
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "loja"]);
    run(["spec", "new", "carrinho"]);
    const spec = path.join(dir, ".doctrina", "specs", "carrinho", "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8").replace(/### Ubiquitous\n\n-\n/, "### Ubiquitous\n\n- The system shall sum the item prices in `total(itens)`.\n"));
    run(["index", "rebuild"]);
    run(["work", "cupom no total do carrinho", "--id", "0001-cupom", "--quiet"]);
    const delta = path.join(dir, ".doctrina", "changes", "0001-cupom", "specs", "carrinho", "delta.md");
    assert.match(readFileSync(delta, "utf8"), /`doctrina change delta` confirms it: writing the first\s+op removes this comment\. Do not delete it by hand\./);
    const d = run(["change", "delta", "0001-cupom", "carrinho", "--requirement", "event: When a cupom is given, the system shall take its percent off in `total(itens, cupom)`."]);
    assert.equal(d.status, 0, d.stdout + d.stderr);
    assert.doesNotMatch(readFileSync(delta, "utf8"), /RANKED GUESS/);
    assert.match(d.stdout, /advice only — the close does not stop on these/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the docs gate's command signal names the line that carries it, never the scaffold's own box", () => {
  const { dir } = sandbox();
  try {
    const ch = path.join(dir, ".doctrina", "changes", "0001-x");
    mkdirSync(ch, { recursive: true });
    writeFileSync(path.join(ch, "proposal.md"), [
      "# Change 0001-x", "", "## What", "", "- adds tests, so `doctrina verify` runs real checks.", "",
      "## Verification", "", "- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).", "",
    ].join("\n"));
    assert.deepEqual(signalSites(dir, ch, ["commands: verify"]), [".doctrina/changes/0001-x/proposal.md:5  - adds tests, so `doctrina verify` runs real checks."]);
    assert.deepEqual(signalSites(dir, ch, ["declared surface: api"]), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
