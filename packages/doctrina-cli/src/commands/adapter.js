// @ts-check
import path from "node:path";
import process from "node:process";
import { exists, isFile, mkdirp, pruneEmptyDirs, read, relPath, remove, write } from "../lib/fs-ops.js";
import { applyAdapterMigration, planAdapterMigration } from "../lib/adapters.js";
import { relinkShadow, shadowRootOf } from "../lib/workspace.js";
import {
  ADAPTER_STATES, adapterFiles, describeAdapter, listAdapterNames, renderAdapterFile,
  isMergedConfig, mergeJson, unmergeJson, containsJson, holdsAnyOf, doctrinaRunner, retireDoctrinaHooks,
} from "../lib/adapters.js";
import { flagBool } from "../lib/args.js";
import { today } from "../lib/dates.js";
import { c } from "../lib/colors.js";
import { suggest } from "../lib/suggest.js";
import { notADoctrinaProject } from "../lib/exit-codes.js";
import { projectName } from "../lib/project.js";
import { applySkillExport } from "../lib/skill-export.js";

// `doctrina adapter` — add, remove, and inventory agent adapters (audit
// item C1).
//
// Before this command the only way to add an adapter to an existing project
// was `doctrina init --agent <name> --force`, because `init` refuses to run
// twice. That path regenerated AGENTS.md and .doctrina/product.md from
// blank templates, silently destroying every hand-authored rule and the
// product definition. `adapter add` is strictly additive: it writes that
// adapter's own files and never reads or writes AGENTS.md, product.md, or
// any other project artifact.

const SUBCOMMANDS = ["list", "add", "remove"];

export const flags = { boolean: ["json", "force"], string: [] };

export async function run(positional, cmdFlags) {
  const sub = positional[0];
  if (!SUBCOMMANDS.includes(sub)) {
    console.error(c.red("error:") + ` unknown adapter subcommand "${sub ?? ""}"`);
    const guess = suggest(sub, SUBCOMMANDS);
    console.error(c.gray("hint: ") + (guess
      ? `did you mean \`doctrina adapter ${guess}\`?`
      : `available: ${SUBCOMMANDS.join(", ")}`));
    return 2;
  }
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  if (sub === "list") return adapterList(projectRoot);
  if (sub === "add") return adapterAdd(projectRoot, positional[1], cmdFlags);
  return adapterRemove(projectRoot, positional[1], cmdFlags);
}

function adapterList(projectRoot) {
  const names = listAdapterNames(projectRoot);
  if (names.length === 0) {
    console.log(c.gray("no adapters available (no templates/adapters directory found)"));
    return 0;
  }
  const rows = names.map((n) => describeAdapter(projectRoot, n));
  const label = {
    [ADAPTER_STATES.INSTALLED]: c.green("installed"),
    [ADAPTER_STATES.AVAILABLE]: c.gray("available"),
    [ADAPTER_STATES.NATIVE]: c.cyan("native   "),
  };

  console.log(c.bold("Agent adapters:"));
  console.log("");
  for (const r of rows) {
    const suffix = r.state === ADAPTER_STATES.NATIVE
      ? c.gray("reads AGENTS.md directly — no file needed")
      : c.gray(`${r.installed.length}/${r.files.length} file${r.files.length === 1 ? "" : "s"}` +
        (r.source === "project" ? " · project template" : ""));
    console.log(`  ${label[r.state]}  ${c.cyan(r.name.padEnd(10))}  ${suffix}`);
  }
  console.log("");
  const installed = rows.filter((r) => r.state === ADAPTER_STATES.INSTALLED).length;
  const native = rows.filter((r) => r.state === ADAPTER_STATES.NATIVE).length;
  console.log(c.gray(
    `${installed} installed · ${rows.length - installed - native} available · ${native} native. ` +
    "Add one: ") + c.cyan("doctrina adapter add <name>"));
  return 0;
}

function adapterAdd(projectRoot, name, cmdFlags) {
  if (!name) {
    console.error(c.red("error:") + " adapter add requires a name (see `doctrina adapter list`)");
    return 2;
  }
  const spec = adapterFiles(projectRoot, name);
  if (!spec) {
    console.error(c.red("error:") + ` unknown adapter "${name}"`);
    const guess = suggest(name, listAdapterNames(projectRoot));
    console.error(c.gray("hint: ") + (guess
      ? `did you mean \`doctrina adapter add ${guess}\`?`
      : "run `doctrina adapter list` for the available adapters"));
    return 2;
  }
  if (spec.files.length === 0) {
    console.log(c.cyan("native  ") + ` ${name} reads AGENTS.md directly — nothing to install`);
    console.log(c.gray("Its rules already reach the agent through the hub at AGENTS.md."));
    return 0;
  }

  const force = flagBool(cmdFlags, "force", false);
  const tokens = {
    PROJECT_NAME: projectName(projectRoot),
    PROJECT_DESCRIPTION: "",
    DATE: today(),
    DOCTRINA_RUN: doctrinaRunner(projectRoot),
  };

  // Additive by construction: only this adapter's own files are touched,
  // and an existing one is left alone unless --force is given. AGENTS.md
  // and product.md are never read or written here.
  let written = 0;
  let skipped = 0;
  for (const file of spec.files) {
    const dest = path.join(projectRoot, file.relativePath);
    // A shared settings file is merged, never overwritten nor skipped
    // (change 0211): the user's own keys stay, ours are added once.
    if (isMergedConfig(file) && exists(dest)) {
      const merged = mergeInto(dest, renderAdapterFile(file, tokens));
      if (merged === null) {
        console.log(c.yellow("skip   ") + ` ${file.relativePath} (not valid JSON — add the entries by hand)`);
        skipped += 1;
      } else if (merged) {
        console.log(c.green("merged ") + ` ${file.relativePath}`);
        written += 1;
      } else {
        console.log(c.gray("ok     ") + ` ${file.relativePath} (already holds the doctrina entries)`);
      }
      continue;
    }
    if (exists(dest) && !force) {
      console.log(c.yellow("skip   ") + ` ${file.relativePath} (already present; --force overwrites)`);
      skipped += 1;
      continue;
    }
    mkdirp(path.dirname(dest));
    write(dest, renderAdapterFile(file, tokens), { force: true });
    console.log(c.green("created") + ` ${relPath(projectRoot, dest)}`);
    written += 1;
  }

  // An adapter installed before its files moved (change 0238): the copies
  // the CLI wrote under the old paths go, an edited one stays and is named.
  const filesRoot = shadowRootOf(projectRoot) ?? projectRoot;
  const moves = planAdapterMigration(projectRoot, tokens, filesRoot);
  const gone = applyAdapterMigration(filesRoot, moves);
  relinkShadow(projectRoot, gone);
  for (const g of gone) console.log(c.green("removed") + ` ${g.rel} (replaced by its skill)`);
  for (const rel of moves.kept) console.log(c.yellow("kept   ") + ` ${rel} (edited since install — Cursor now reads the skill; remove it once your edits are moved)`);
  console.log("");
  console.log(`${c.bold("Adapter " + name)} — ${written} file${written === 1 ? "" : "s"} written` +
    (skipped > 0 ? `, ${skipped} left alone` : "") +
    (spec.source === "project" ? c.gray(" (from .doctrina/templates/adapters/)") : ""));
  // The project's skills follow the agent in (change 0212): with the claude
  // adapter, `.claude/skills/` becomes an export root.
  const exported = applySkillExport(projectRoot);
  if (exported.writes.length > 0) {
    console.log(c.green("export ") + ` ${exported.writes.length} skill file${exported.writes.length === 1 ? "" : "s"} where the agent discovers skills`);
  }
  console.log(c.gray("Additive only: AGENTS.md and .doctrina/product.md were not touched."));
  return 0;
}

function adapterRemove(projectRoot, name, cmdFlags) {
  if (!name) {
    console.error(c.red("error:") + " adapter remove requires a name (see `doctrina adapter list`)");
    return 2;
  }
  const spec = adapterFiles(projectRoot, name);
  if (!spec) {
    console.error(c.red("error:") + ` unknown adapter "${name}"`);
    return 2;
  }
  if (spec.files.length === 0) {
    console.log(c.cyan("native  ") + ` ${name} installs no files — nothing to remove`);
    return 0;
  }

  // Only delete files this adapter created AND that still match what it
  // would write. A file the user edited is theirs now; --force overrides.
  const force = flagBool(cmdFlags, "force", false);
  const tokens = { PROJECT_NAME: projectName(projectRoot), PROJECT_DESCRIPTION: "", DATE: today(), DOCTRINA_RUN: doctrinaRunner(projectRoot) };
  let removed = 0;
  let kept = 0;
  // Directories a removed file lived in, innermost first. Only these are
  // considered for pruning: a directory the adapter never wrote into is not
  // this command's to tidy.
  const vacated = new Set();
  for (const file of spec.files) {
    const dest = path.join(projectRoot, file.relativePath);
    if (!isFile(dest)) continue;
    // A shared settings file loses only the entries this adapter added;
    // the file goes only when nothing of the user's is left in it.
    if (isMergedConfig(file)) {
      const left = unmergeFrom(dest, renderAdapterFile(file, tokens));
      if (left === undefined) {
        console.log(c.yellow("kept   ") + ` ${file.relativePath} (not valid JSON — remove the doctrina entries by hand)`);
        kept += 1;
        continue;
      }
      if (left === UNTOUCHED) {
        console.log(c.gray("kept   ") + ` ${file.relativePath} (holds no doctrina entries — yours)`);
        continue;
      }
      if (left !== null) {
        console.log(c.green("updated") + ` ${file.relativePath} (doctrina entries removed; yours kept)`);
        continue;
      }
      remove(dest);
      console.log(c.green("removed") + ` ${file.relativePath}`);
      removed += 1;
      vacated.add(path.dirname(dest));
      continue;
    }
    const pristine = normalise(read(dest)) === normalise(renderAdapterFile(file, tokens));
    if (!pristine && !force) {
      console.log(c.yellow("kept   ") + ` ${file.relativePath} (edited since install; --force removes it)`);
      kept += 1;
      continue;
    }
    remove(dest);
    console.log(c.green("removed") + ` ${file.relativePath}`);
    removed += 1;
    vacated.add(path.dirname(dest));
  }

  // `add` calls mkdirp on the way in, so `remove` unmakes what it made on
  // the way out. Without this the six files went and `.claude/` plus
  // `.claude/commands/` stayed — and an empty `.claude/` is not neutral: it
  // is a configuration root the next agent finds and treats as present.
  // Only EMPTY directories are pruned, walking up and stopping at the first
  // one that still holds anything, so a kept (edited) file or anything of
  // the user's keeps its whole directory chain alive.
  const pruned = [];
  for (const dir of [...vacated].sort((a, b) => b.length - a.length)) {
    for (const gone of pruneEmptyDirs(dir, projectRoot)) {
      pruned.push(relPath(projectRoot, gone).replaceAll("\\", "/"));
      console.log(c.green("removed") + ` ${relPath(projectRoot, gone).replaceAll("\\", "/")}/ ` +
        c.gray("(empty)"));
    }
  }

  console.log("");
  console.log(`${c.bold("Adapter " + name)} — ${removed} file${removed === 1 ? "" : "s"} removed` +
    (pruned.length > 0 ? `, ${pruned.length} empty director${pruned.length === 1 ? "y" : "ies"} pruned` : "") +
    (kept > 0 ? `, ${kept} kept (edited)` : ""));
  return 0;
}

// Merge the rendered template into an existing JSON file. Returns true when
// the file changed, false when it already held every entry, null when the
// file is not JSON this command can safely rewrite.
function mergeInto(dest, rendered) {
  let theirs;
  try { theirs = JSON.parse(read(dest)); } catch { return null; }
  const ours = JSON.parse(rendered);
  // A hook an earlier Doctrina wrote with another command is replaced, not kept beside (change 0269).
  const current = retireDoctrinaHooks(theirs, ours);
  if (containsJson(current, ours) && JSON.stringify(current) === JSON.stringify(theirs)) return false;
  write(dest, JSON.stringify(mergeJson(current, ours), null, 2) + "\n", { force: true });
  return true;
}

const UNTOUCHED = Symbol("untouched");

// Take the rendered template's entries back out of a JSON file. Returns what
// is left (written back), null when nothing is (the caller removes the
// file), undefined when the file is not JSON.
function unmergeFrom(dest, rendered) {
  let theirs;
  try { theirs = JSON.parse(read(dest)); } catch { return undefined; }
  // A file holding none of our entries was never ours, or was rewritten by
  // the user since: it is theirs, and stays as it is.
  // A Doctrina hook another version wrote is taken back too (change 0269).
  const retired = retireDoctrinaHooks(theirs, {});
  const changed = JSON.stringify(retired) !== JSON.stringify(theirs);
  if (!holdsAnyOf(theirs, JSON.parse(rendered)) && !changed) return UNTOUCHED;
  const left = unmergeJson(retired, JSON.parse(rendered));
  if (left !== null) write(dest, JSON.stringify(left, null, 2) + "\n", { force: true });
  return left;
}

function normalise(text) {
  return text.replace(/\r\n/g, "\n").trim();
}

function ensureDoctrinaProject(projectRoot) {
  if (!exists(path.join(projectRoot, ".doctrina"))) {
    throw notADoctrinaProject();
  }
}

export const help = `
Usage: doctrina adapter <list|add|remove> [name] [--force]

Add, remove, and inventory the per-agent adapter files that point at
AGENTS.md. Adding an adapter is strictly additive: only that adapter's own
files are written, and AGENTS.md / .doctrina/product.md are never touched.

Subcommands:
  list             Every adapter with its state:
                     installed — its files are present
                     available — it ships files and none are installed
                     native    — the agent reads AGENTS.md directly and
                                 needs no file at all
  add <name>       Install one adapter's files. An existing file is left
                   alone unless --force is given.
  remove <name>    Delete the files this adapter created. A file edited
                   since install is kept unless --force is given.

Custom adapters: a directory at .doctrina/templates/adapters/<name>/ is
installable by name and takes precedence over a bundled adapter of the
same name.

Options:
  --force          With add, overwrite an existing file; with remove,
                   delete a file that was edited after install.
`;
