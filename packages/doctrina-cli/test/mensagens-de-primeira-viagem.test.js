// @ts-check
// Change 0302: the round-4 dogfood's first-contact frictions, each a message
// that said too little or a door that let a false claim through.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { installsOnPath } from "../src/lib/install.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");

function sandbox() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0302-"));
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  const run = (/** @type {string[]} */ args, cwd = dir) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  return { dir, run };
}

test("intake --from-code with code only under src/ names the folder instead of '0 candidate areas'", () => {
  const { dir, run } = sandbox();
  try {
    mkdirSync(path.join(dir, "src"));
    writeFileSync(path.join(dir, "src", "carrinho.js"), "export const total = (itens) => itens.reduce((a, b) => a + b, 0);\n");
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "loja", scripts: { test: "node --test" } }));
    run(["init", "--non-interactive", "--project-name", "loja"]);
    const r = run(["intake", "--from-code"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /no candidate area under the conventional roots — read src\//);
    assert.doesNotMatch(r.stdout, /0 candidate areas/);

    // verify --init seeds `npm test` over no test file: said now, with the example.
    const v = run(["verify", "--init"]);
    assert.match(v.stdout, /note: the inventory found no test file, so "test" will fail as "ran no test"/);
    assert.match(v.stdout, /"expect": \{"require_output_matches": "<regex>"\}/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("intake --converted refuses over a product.md that is still the template", () => {
  const { dir, run } = sandbox();
  try {
    run(["init", "--non-interactive", "--project-name", "loja"]);
    run(["intake", "--text", "A loja vende livros pela internet para leitores no Brasil, com entrega em até 5 dias."]);
    const r = run(["intake", "--converted"]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    // Change 0335: the refusal names the headings it reads, in both languages.
    assert.match(r.stderr, /product\.md is still the template: none of ## Vision, ## Problem, ## Target users is written/);
    assert.match(r.stderr, /in Portuguese: ## Visão, ## Problema, ## Usuários-alvo/);
    const product = path.join(dir, ".doctrina", "product.md");
    const template = readFileSync(product, "utf8");
    // Written in Portuguese, under Portuguese headings, it converts.
    writeFileSync(product, template.replace(/## Vision\n/, "## Visão\n\nUma livraria online.\n"));
    assert.equal(run(["intake", "--converted"]).status, 0, "a ## Visão section counts as the Vision");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("spec set refuses [verified] with no cited proof, and cites the test it is given", () => {
  const { dir, run } = sandbox();
  try {
    run(["init", "--non-interactive", "--project-name", "loja"]);
    run(["spec", "new", "carrinho"]);
    const specPath = path.join(dir, ".doctrina", "specs", "carrinho", "spec.md");
    writeFileSync(specPath, readFileSync(specPath, "utf8").replace("1. [unverified] <observable signal>", "1. [unverified] an empty cart totals 0"));
    run(["index", "rebuild"]);
    const bare = run(["spec", "set", "carrinho", "--criterion", "1:verified"]);
    assert.equal(bare.status, 2, bare.stdout + bare.stderr);
    assert.match(bare.stderr, /criterion #1 cites no proof.*--criterion "1:verified:<path to the test>"/);
    assert.match(readFileSync(specPath, "utf8"), /1\. \[unverified\] an empty cart totals 0/, "left untouched");
    const cited = run(["spec", "set", "carrinho", "--criterion", "1:verified:test/carrinho.test.js"]);
    assert.equal(cited.status, 0, cited.stdout + cited.stderr);
    assert.match(readFileSync(specPath, "utf8"), /1\. \[verified\] an empty cart totals 0 — verified by `test\/carrinho\.test\.js`/);
    // A criterion that already cites its proof is not cited twice.
    assert.equal(run(["spec", "set", "carrinho", "--criterion", "1:verified:test/carrinho.test.js"]).status, 0);
    const line = readFileSync(specPath, "utf8").split("\n").find((l) => l.startsWith("1. ")) ?? "";
    assert.equal((line.match(/verified by/g) ?? []).length, 1, line);
    assert.equal(run(["spec", "set", "carrinho", "--criterion", "1:verified:test/total.test.js"]).status, 0);
    assert.match(readFileSync(specPath, "utf8"), /1\. \[verified\] an empty cart totals 0 — verified by `test\/carrinho\.test\.js`, `test\/total\.test\.js`/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("change tick names the Verification claims it ticked", () => {
  const { dir, run } = sandbox();
  try {
    run(["init", "--non-interactive", "--project-name", "loja"]);
    run(["work", "a chore", "--chore", "--id", "0001-chore", "--quiet"]);
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-chore", "tasks.md"), "# Tasks\n\n- [ ] tidy\n");
    // A claim no gate attests: --all ticks it and says so. (Change 0334:
    // "Automated checks pass" is no longer one --all ticks without a gate.)
    const proposal = path.join(dir, ".doctrina", "changes", "0001-chore", "proposal.md");
    writeFileSync(proposal, readFileSync(proposal, "utf8").replace(/(## Verification[\s\S]*?)(\n- \[ \] Automated)/, "$1\n- [ ] The README renders on the hosting page.$2"));
    const r = run(["change", "tick", "0001-chore", "--all"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /note: \d+ of them (?:is a Verification claim|are Verification claims) — each says something was proven/);
    assert.match(r.stdout, /doctrina close 0001-chore` runs them again before it archives/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a hand-written launcher with an unquoted path is read as the CLI it runs, not as another install", { skip: process.platform === "win32" }, () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0302-bin-"));
  try {
    writeFileSync(path.join(dir, "doctrina"), `#!/bin/sh\nexec node ${cliEntry} "$@"\n`);
    chmodSync(path.join(dir, "doctrina"), 0o755);
    const [first] = installsOnPath({ PATH: dir }, "linux");
    assert.ok(first, "found");
    assert.equal(first.running, true, JSON.stringify(first));
    assert.ok(first.version, "its version is known");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
