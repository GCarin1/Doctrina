// @ts-check
// Change 0332: two dogfood runs filled a new spec by rewriting its scaffold
// with a script. `spec new` writes the content from flags, through the ops a
// delta uses, all of it or none.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("spec new writes Purpose, requirements, criteria and Realizes from flags, and refuses a bad section with nothing written", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0332-"));
  try {
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") } });
    run(["init", "--non-interactive", "--project-name", "p"]);
    const made = run(["spec", "new", "pagamento", "--purpose", "Takes payments and refunds them.",
      "--requirement", "ubiquitous: The system shall record every payment.",
      "--requirement", "event: When a refund is asked, the system shall void the payment.",
      "--criterion", "[unverified] a refund voids the payment", "--criterion", "[unverified] every payment is recorded",
      "--realizes", "n/a — internal"]);
    assert.equal(made.status, 0, made.stdout + made.stderr);
    assert.match(made.stdout, /filled {2}Purpose, 2 requirements, 2 criteria, Realizes/);
    const spec = readFileSync(path.join(dir, ".doctrina", "specs", "pagamento", "spec.md"), "utf8");
    assert.match(spec, /^\*\*Realizes:\*\* n\/a — internal$/m);
    assert.match(spec, /## Purpose\n\n<!--[^\n]*-->\n\nTakes payments and refunds them\.\n/);
    assert.match(spec, /### Ubiquitous\n\n- The system shall record every payment\.\n/);
    assert.match(spec, /### Event-driven\n\n- When a refund is asked, the system shall void the payment\.\n/);
    assert.match(spec, /\n1\. \[unverified\] a refund voids the payment\n2\. \[unverified\] every payment is recorded\n/);
    assert.doesNotMatch(spec, /<observable signal>/, "the placeholder criterion is replaced");
    assert.equal(run(["validate"]).status, 0);

    const bad = run(["spec", "new", "x", "--requirement", "bogus: y"]);
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /unknown section "bogus" .* nothing written|nothing written[\s\S]*unknown section "bogus"/);
    assert.equal(existsSync(path.join(dir, ".doctrina", "specs", "x")), false);
    assert.equal(run(["spec", "new", "y", "--bug", "--purpose", "z"]).status, 2, "the bug shape takes no content flags");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Change 0336, round 6: four runs inserted **Source:** with sed, every spec
// took a second command for its status, and fourteen Portuguese requirements
// without "deve" surfaced at the next validate — in English.
test("spec new writes Source, Status and Implementation, warns about an EARS shape in the spec's language, and spec set writes Source", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0336-"));
  try {
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") } });
    run(["init", "--non-interactive", "--project-name", "p"]);
    mkdirSync(path.join(dir, "src"));
    writeFileSync(path.join(dir, "src", "compra.js"), "// code\n");
    const made = run(["spec", "new", "compra", "--purpose", "Compra.",
      "--requirement", "ubiquitous: O cliente escolhe um plano, mensal ou anual.",
      "--requirement", "event: Quando o pagamento é aprovado, o sistema deve ativar a assinatura.",
      "--criterion", "[unverified] a assinatura fica ativa",
      "--source", "src/compra.js", "--status", "active", "--implementation", "planned — o código vive no app", "--realizes", "n/a — referência"]);
    assert.equal(made.status, 0, made.stdout + made.stderr);
    assert.match(made.stdout, /filled {2}Purpose, 2 requirements, 1 criterion, Realizes, Source, Status, Implementation/);
    assert.match(made.stdout, /! \.doctrina\/specs\/compra\/spec\.md:\d+ Ubiquitous: falta "deve" — a forma ubíqua é "O sistema deve \.\.\."/);
    const spec = readFileSync(path.join(dir, ".doctrina", "specs", "compra", "spec.md"), "utf8");
    assert.match(spec, /^\*\*Source:\*\* `src\/compra\.js`$/m);
    assert.match(spec, /^\*\*Status:\*\* active$/m);
    assert.match(spec, /^\*\*Implementation:\*\* planned — o código vive no app$/m);
    assert.doesNotMatch(spec, /### State-driven\n\n-\n/, "a section the flags left empty keeps no bullet");
    const v = run(["validate"]);
    assert.doesNotMatch(v.stdout + v.stderr, /error:/, "the index records what the flags wrote");
    const set = run(["spec", "set", "compra", "--source", "src/compra.js, src/{a,b}.js"]);
    assert.equal(set.status, 0, set.stdout + set.stderr);
    assert.match(readFileSync(path.join(dir, ".doctrina", "specs", "compra", "spec.md"), "utf8"), /^\*\*Source:\*\* `src\/compra\.js`, `src\/\{a,b\}\.js`$/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
