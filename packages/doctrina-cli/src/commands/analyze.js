// @ts-check
import path from "node:path";
import process from "node:process";
import { isDir, isFile, read, relPath } from "../lib/fs-ops.js";
import { listHeader } from "../lib/scan.js";
import { stripAnsi } from "../lib/json-out.js";
import { c } from "../lib/colors.js";
import { collectAnalysis } from "../lib/analysis.js";
import { EXIT } from "../lib/exit-codes.js";
import { ensureDoctrinaProject, refuseChangeRef } from "../lib/project.js";

// The findings themselves live in lib/analysis.js, where the gate map reads
// them; this command is their renderer (audit finding F7).
export { collectAnalysis } from "../lib/analysis.js";

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json"], string: [] };

export async function run(positional, _flags) {
  const id = positional[0];
  if (!id) {
    console.error(c.red("error:") + " analyze requires <change-id>");
    return 2;
  }

  const projectRoot = process.cwd();
  // The project first, then the reference. Asked the other way round, a
  // directory that is not a project at all answered `change "x" not found`
  // — which points at creating a change somewhere there is nothing to
  // create it in.
  ensureDoctrinaProject(projectRoot);
  const refused = refuseChangeRef(id);
  if (refused !== null) return refused;
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  if (!isDir(changeDir)) {
    console.error(c.red("error:") + ` change "${id}" not found at ${relPath(projectRoot, changeDir)}`);
    return EXIT.USAGE;
  }

  console.log(`analyzing ${relPath(projectRoot, changeDir)}/`);
  console.log("");

  // An APPLIED change is asked only what still means something (change
  // 0221): its pre-apply checks read the spec the apply wrote as a conflict,
  // and a close stopped after its apply could never be rerun. The integrity
  // checks — the set `archive` asks — still count.
  const proposal = path.join(changeDir, "proposal.md");
  const applied = isFile(proposal) && (listHeader(read(proposal), "Status") ?? "").toLowerCase() === "applied";
  const results = collectAnalysis(projectRoot, changeDir)
    .map((r) => applied && r.kind === "fail" && r.scope === "pre-apply"
      ? { ...r, kind: "info", line: c.gray("- " + stripAnsi(r.line).replace(/^✗\s*/, "") + " (already applied — a pre-apply check, not asked again)") }
      : r);
  for (const r of results) console.log(r.line);
  console.log("");

  const failed = results.filter((r) => r.kind === "fail").length;
  if (failed === 0) {
    // The structure's verdict, said as such (change 0390): "ready to apply"
    // above a closing "fail 2 areas would block the close" read as a
    // contradiction.
    console.log(c.green("ok") + (applied ? " already applied — resuming: the integrity checks pass" : " the deltas apply cleanly — that is the structure only; whether the close passes is said below"));
  } else {
    console.log(c.red("fail") + ` ${failed} issue${failed === 1 ? "" : "s"}`);
  }
  return failed === 0 ? 0 : 1;
}

export const help = `
Usage: doctrina analyze <change-id>

Inspect a change folder before applying. Reports on proposal,
tasks, design, and each spec delta. Exits 0 when no failures, 1
otherwise. Does not modify any files.
`;
