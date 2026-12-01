// @ts-check
// Change 0301: a delta appended a requirement citing `total(itens,
// percentual = 0)` while an untouched one kept saying `total(itens)`. Nothing
// was removed, so the stale-value advice of change 0280 had nothing to
// compare, and the close passed with the spec saying something false. The
// name of the call is the link: the advice now names that line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { staleProse } from "../src/lib/delta-advice.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const SPEC = (/** @type {string} */ extra) => `# Spec — carrinho

**Capability:** carrinho
**Version:** 0.1.0

## Purpose

Soma o carrinho com \`total(itens)\`.

## Requirements (EARS)

### Ubiquitous

- The system shall sum the item prices in \`total(itens)\` of \`src/carrinho.js\`.
${extra}
## Acceptance criteria

1. [unverified] an empty cart totals 0
`;

test("an untouched line citing a call the delta writes with other arguments is named", () => {
  const after = SPEC("- The system shall take the percent off in `total(itens, percentual = 0)`.\n");
  const found = staleProse(SPEC(""), after);
  assert.deepEqual(found.map((f) => [f.section, f.token, f.now]), [
    ["Purpose", "`total(itens)`", "`total(itens, percentual = 0)`"],
    ["Requirements (EARS)", "`total(itens)`", "`total(itens, percentual = 0)`"],
  ]);
  assert.deepEqual(staleProse(SPEC(""), SPEC("- The system shall log each `total(itens)` call.\n")), [], "the same call, the same arguments");
  assert.deepEqual(staleProse(SPEC(""), SPEC("- The system shall round in `arredonda(valor)`.\n")), [], "another call");
});

test("change delta prints the stale call before anything lands", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0301-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "loja"]);
    run(["spec", "new", "carrinho"]);
    const specPath = path.join(dir, ".doctrina", "specs", "carrinho", "spec.md");
    writeFileSync(specPath, readFileSync(specPath, "utf8")
      .replace(/### Ubiquitous\n\n-\n/, "### Ubiquitous\n\n- The system shall sum the item prices in `total(itens)`.\n")
      .replace("1. [unverified] <observable signal>", "1. [unverified] an empty cart totals 0"));
    run(["index", "rebuild"]);
    run(["work", "cupom", "--id", "0001-cupom", "--capability", "carrinho", "--quiet"]);
    const d = run(["change", "delta", "0001-cupom", "carrinho", "--requirement", "event: When a cupom is given, the system shall take its percent off in `total(itens, percentual = 0)`."]);
    assert.equal(d.status, 0, d.stdout + d.stderr);
    assert.match(d.stdout + d.stderr, /spec\.md:\d+ Requirements \(EARS\) still says `total\(itens\)`, and the delta writes `total\(itens, percentual = 0\)`/);
    assert.match(d.stdout + d.stderr, /--replace-requirement/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
