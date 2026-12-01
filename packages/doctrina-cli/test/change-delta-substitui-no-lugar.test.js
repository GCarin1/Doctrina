// @ts-check
// Change 0288: change delta only appended — a requirement changed from 60 to
// 90 days needed a hand-edited ops block, and replace-criterion appeared
// nowhere in the help, so agents removed and re-appended (renumbering).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("--replace-requirement and --replace-criterion rewrite in place, keeping the number, and the help names them", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0288-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    run(["init", "--non-interactive", "--project-name", "qa"]);
    run(["spec", "new", "pausa"]);
    const p = path.join(dir, ".doctrina", "specs", "pausa", "spec.md");
    writeFileSync(p, readFileSync(p, "utf8")
      .replace(/### Ubiquitous\n\n-\n/, "### Ubiquitous\n\n- O sistema deve permitir pausar por até 60 dias.\n")
      .replace("1. [unverified] <observable signal>", "1. [unverified] uma pausa de 60 dias é aceita\n2. [unverified] a cobrança para durante a pausa"));
    run(["index", "rebuild"]);
    run(["work", "pausa de 90 dias", "--id", "0001-pausa", "--capability", "pausa", "--quiet"]);
    const d = run(["change", "delta", "0001-pausa", "pausa",
      "--replace-requirement", "ubiquitous 1: O sistema deve permitir pausar por até 90 dias.",
      "--replace-criterion", "1: [unverified] uma pausa de 90 dias é aceita"]);
    assert.equal(d.status, 0, d.stderr);
    assert.match(d.stdout, /replace-requirement, replace-criterion|replace-criterion, replace-requirement/);
    assert.doesNotMatch(d.stdout, /still says "60 dias"/, "nothing left behind");
    const ck = run(["change", "check", "0001-pausa", "--verbose"]);
    assert.match(ck.stdout, /1\. \[unverified\] uma pausa de 90 dias é aceita/);
    assert.match(ck.stdout, /2\. \[unverified\] a cobrança para durante a pausa/, "the second keeps its number");
    const help = run(["change", "--help"]).stdout;
    assert.match(help, /--replace-requirement "<section> <n>: <text>"/);
    assert.match(help, /replace-criterion 3: \[unverified\]/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
