// @ts-check
import path from "node:path";
import process from "node:process";
import { chmodSync } from "node:fs";
import { exists, mkdirp, read, relPath, write } from "../lib/fs-ops.js";
import { locateTemplatesDir, substitute } from "../lib/templates.js";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
import { flagBool, flagString } from "../lib/args.js";
import { installAgentHook } from "../lib/agent-hooks.js";
import { c } from "../lib/colors.js";
import { suggest } from "../lib/suggest.js";
import { EXIT } from "../lib/exit-codes.js";

const SUBCOMMANDS = ["install"];

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json", "force"], string: ["agent"] };

export async function run(positional, flags) {
  const sub = positional[0];
  if (!SUBCOMMANDS.includes(sub)) {
    console.error(c.red("error:") + ` unknown hooks subcommand "${sub ?? ""}"`);
    const guess = suggest(sub, SUBCOMMANDS);
    console.error(c.gray("hint: ") + (guess
      ? `did you mean \`doctrina hooks ${guess}\`?`
      : `available: ${SUBCOMMANDS.join(", ")}`));
    return 2;
  }

  const force = flagBool(flags, "force", false);
  const projectRoot = process.cwd();

  // --agent (change 0203): the agent's PreToolUse hook that runs
  // `doctrina guard hook`, merged into the agent's own settings file.
  const agent = flagString(flags, "agent");
  if (agent !== undefined) {
    if (!exists(path.join(projectRoot, ".doctrina"))) {
      console.error(c.red("error:") + " not a Doctrina project (no .doctrina/ in cwd)");
      return EXIT.PRECONDITION;
    }
    const result = installAgentHook(projectRoot, agent);
    if (result.error) {
      console.error(c.red("error:") + ` ${result.error}`);
      return EXIT.USAGE;
    }
    console.log((result.changed ? c.green("installed") : c.gray("kept     ")) + ` ${result.file}` + (result.changed ? "" : c.gray(" (the guard hook is already there)")));
    console.log(`Before each tool call the agent runs ${c.cyan(result.command)}:`);
    console.log(c.gray("  protected zones, writes outside a governed scope, secrets in an edit, and"));
    console.log(c.gray("  `doctrina change approve|unblock|waive` are refused. `doctrina` must be on the PATH."));
    return EXIT.OK;
  }

  if (!exists(path.join(projectRoot, ".git"))) {
    // A PRECONDITION, not a gate: nothing was measured and found wanting,
    // the place to put the hook simply does not exist yet. Class 1 told an
    // agent to fix its work and retry the same command, which never clears.
    console.error(c.red("error:") + " not a git repository (no .git/ in cwd)");
    console.error(c.gray("hint: ") + "run `git init` here, then `doctrina hooks install`");
    return EXIT.PRECONDITION;
  }

  const hooksDir = path.join(projectRoot, ".git", "hooks");
  mkdirp(hooksDir);

  const target = path.join(hooksDir, "pre-commit");
  if (exists(target) && !force) {
    console.error(c.red("error:") + ` ${relPath(projectRoot, target)} already exists (pass --force to overwrite)`);
    return 1;
  }

  const templatesDir = locateTemplatesDir();
  const tplPath = path.join(templatesDir, "hooks", "pre-commit.sample");
  // The hook pins the CLI that installed it (change 0116). `.git/hooks/` is
  // local to the clone, so an absolute path is the right thing to write;
  // a bare `doctrina` ran whichever release was on the PATH — a global
  // 0.15.0 under a 0.15.1 tree rewrote the stamp backwards on every commit.
  // `DOCTRINA=` in the environment overrides it.
  const entry = path.resolve(here, "..", "index.js").replaceAll("\\", "/");
  const body = substitute(read(tplPath), { DOCTRINA_BIN: `node \"${entry}\"` });
  write(target, body, { force: true });
  chmodSync(target, 0o755);
  console.log(c.green("installed") + ` ${relPath(projectRoot, target)}`);
  console.log(`The hook runs ${c.cyan("doctrina validate --fix")} before each commit:`);
  console.log(c.gray("  it rebuilds index.json from the tree (healing drift, re-staging it)"));
  console.log(c.gray("  and still blocks the commit on errors a rebuild cannot heal."));
  return 0;
}

export const help = `
Usage: doctrina hooks install [--force]
       doctrina hooks install --agent claude|cursor

Install the Doctrina pre-commit hook into .git/hooks/pre-commit.
The hook runs \`doctrina validate --fix\`: it regenerates index.json
from the tree (healing the most common gate failure — a hand-edited
header that drifted the index — and re-staging the repaired index)
and still blocks the commit on errors a rebuild cannot heal. Edit the
installed hook freely; to gate without auto-repair, swap the line for a
bare \`doctrina validate\`.

With --agent, install the agent's guard hook instead: a PreToolUse entry
in .claude/settings.json (claude) or a beforeShellExecution and
beforeReadFile entry in .cursor/hooks.json (cursor) that runs
\`doctrina guard hook --agent <name>\`. The file is merged, never replaced,
and running it twice changes nothing.

Options:
  --force    Overwrite an existing pre-commit hook
  --agent    claude or cursor: install the agent guard hook instead
`;
