// @ts-check
// Change 0376 (dogfood 8, item 5): on a Risk: high capability the agent met
// the approval only in `change check`; `next` said "complete 2 open tasks"
// and the close said "tick the boxes" while the tick refused without an
// approval. Now work, next and close name the approval first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("work, next and close name the approval a high-risk change waits for", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "approval-early-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["verify", "--init"]);
    run(["spec", "new", "pagamento"]);
    run(["spec", "set", "pagamento", "--risk", "high"]);
    const work = run(["work", "--capability", "pagamento", "taxa de conveniencia", "--id", "0001-taxa"]);
    assert.match(work.stdout, /approval first: pagamento is Risk: high — do steps 1–4 \(the plan: context, delta, task cards\), then STOP before step 5/);
    assert.match(work.stdout, /it needs your approval of the plan before it is implemented/);

    const ch = path.join(dir, ".doctrina", "changes", "0001-taxa");
    writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [ ] add the fee\n  Files: src/pagamento.js\n  Verify: node -e \"process.exit(0)\"\n");
    const next = run(["next"]);
    assert.match(next.stdout, /0001-taxa touches pagamento \(Risk: high\) and its plan has not been approved/);
    assert.doesNotMatch(next.stdout, /complete 1 open task/);

    const close = run(["close", "0001-taxa"]);
    assert.equal(close.status, 1);
    assert.match(close.stderr, /close stopped before applying anything — 0001-taxa touches a high-risk capability \(pagamento\)/);
    assert.match(close.stderr, /a person's step, not the agent's/);
    assert.doesNotMatch(close.stderr, /prove each box and tick it/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
