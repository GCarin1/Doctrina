// @ts-check
import path from "node:path";
import { attachCommand, shadowedCloneAt } from "../lib/workspace-view.js";
import process from "node:process";
import { exists, isDir, isFile, read, relPath, write } from "../lib/fs-ops.js";
import { locateTemplatesDir, loadTemplateTree, materialiseEntry, substitute } from "../lib/templates.js";
import {
  surfaceBlock, findSurfaceBlock, agentChangelogBlock, findAgentChangelogBlock, SURFACE_PROFILES,
} from "../lib/commands.js";
import * as idx from "../lib/index-json.js";
import { scaffoldConfig } from "../lib/config.js";
import { applyPreset, describePreset, planPreset, readPreset } from "../lib/preset.js";
import { deriveIndex } from "../lib/scan.js";
import { today } from "../lib/dates.js";
import { cliVersion } from "../lib/version.js";
import { flagBool, flagString, flagGivenWithoutValue } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { EXIT } from "../lib/exit-codes.js";
import { ask, isInteractive } from "../lib/prompt.js";
import { doctrinaRunner, mergeJson, retireDoctrinaHooks } from "../lib/adapters.js";
import { looksLikePath, writeIntakeFile, printBootstrapPlaybook, warnIfThinIntake, nextStepAfterInit } from "../lib/intake-model.js";
import { holdsNoCode, inventory } from "../lib/code-inventory.js";

const SUPPORTED_AGENTS = [
  "claude",
  "codex",
  "cursor",
  "copilot",
  "gemini",
  "aider",
  "windsurf",
  "continue",
  "amp",
  "devin",
  "factory",
  "jules",
  "kiro",
];

export const flags = {
  boolean: ["json", "force", "non-interactive", "overwrite-content"],
  string: ["project-name", "project-description", "agent", "intake", "intake-text", "from", "date", "surface", "preset"],
};

export async function run(_positional, flags) {
  const force = flagBool(flags, "force", false);
  const nonInteractive = flagBool(flags, "non-interactive", false);
  const projectRoot = process.cwd();
  // A clone of a shadowed repository (third audit, change 0234): its context
  // lives in the workspace, and a .doctrina/ planted here is one the
  // repository may not carry — and one the workspace would never see.
  const clone = force ? null : shadowedCloneAt(projectRoot);
  if (clone && !path.resolve(projectRoot).startsWith(path.resolve(clone.wsDir) + path.sep)) {
    console.error(c.red("error:") + ` this repository is the workspace's shadowed "${clone.name}" (registered at ${clone.path}) — its context lives in the workspace, not here`);
    console.error(c.gray("hint: ") + `link it here instead: \`${attachCommand(clone, projectRoot)}\` — or pass --force to init a separate project anyway`);
    return EXIT.PRECONDITION;
  }
  const projectName = flagString(flags, "project-name") ?? path.basename(projectRoot);
  const date = flagString(flags, "date") ?? today();

  // --intake hands over the FULL description up front (ADR 0005); the
  // one-line summary is then derived instead of prompted for.
  const intakeFile = flagString(flags, "intake");
  const intakeText = flagString(flags, "intake-text");
  let intakeBody = null;
  let intakeSource = null;
  // Onboarding is ONE moment, so it gets one command (change 0051). The
  // separation between `init` and `intake` is an architectural fact — `init`
  // refuses to read language, ADR 0005 — and it was being charged to the
  // user as two steps of setup. Both commands stay: `intake` is still the
  // door for converting a description in a project that already exists.
  if (intakeFile && intakeText !== undefined) {
    console.error(c.red("error:") + " pass --intake <file> or --intake-text \"<text>\", not both");
    return EXIT.USAGE;
  }
  // A flag written without a value is a usage error, never a silent fallback
  // to "no intake": the operator asked for one and would get a project
  // without it, and nothing would say so.
  for (const name of ["intake", "intake-text"]) {
    if (flagGivenWithoutValue(flags, name)) {
      console.error(c.red("error:") + ` --${name} needs a value`);
      console.error(c.gray("hint: ") + (name === "intake"
        ? "doctrina init --intake ./description.md"
        : "doctrina init --intake-text \"<the whole project description>\""));
      return EXIT.USAGE;
    }
  }
  if (typeof intakeText === "string" && intakeText.trim() !== "") {
    intakeBody = intakeText;
    intakeSource = "inline (--intake-text)";
  }
  if (intakeFile) {
    const intakeAbs = path.resolve(projectRoot, intakeFile);
    if (isFile(intakeAbs)) {
      intakeBody = read(intakeAbs);
      intakeSource = relPath(projectRoot, intakeAbs);
      if (intakeBody.trim().length === 0) {
        console.error(c.red("error:") + ` --intake file is empty: ${intakeFile}`);
        return 1;
      }
    } else if (looksLikePath(intakeFile)) {
      console.error(c.red("error:") + ` --intake file not found: ${intakeFile}`);
      console.error(c.gray("hint: ") +
        'to pass the description itself, use `--intake-text "<description>"`');
      return 1;
    } else {
      // The same rule `intake` applies to its positional (change 0071): the
      // two commands answer the same input shape the same way, so an agent
      // that learned one is not surprised by the other.
      intakeBody = intakeFile;
      intakeSource = "inline";
      console.error(c.gray("note:  ") +
        'read as the description itself, not as a file — `--intake-text "<description>"` says so explicitly');
    }
  }

  let description = flagString(flags, "project-description") ?? "";
  if (!description && intakeBody) {
    description = firstLineSummary(intakeBody);
  }
  // The description prompt used to run unconditionally, without the
  // isTTY check the adapter prompt already had. A non-interactive caller
  // that forgot --non-interactive read EOF, got an empty answer, and
  // scaffolded a project with a blank description — silently (C9).
  // At a terminal, ONE question, and its answer is the intake (change 0173):
  // it was asked as a one-line description, written into product.md, and
  // then `next` asked for the same thing again as an intake. A person
  // describes the project once.
  let intakeFromTty = false;
  if (!description && !nonInteractive) {
    if (isInteractive()) {
      const answer = await ask("Describe the project — what it is, who it is for, what it must do:");
      if (answer && answer.trim() !== "") {
        intakeBody = answer.trim();
        intakeSource = "typed at `doctrina init`";
        intakeFromTty = true;
        description = firstLineSummary(intakeBody);
      }
    }
    if (!description) {
      console.error(c.red("error:") + " no project description given and no terminal to ask on");
      console.error(c.gray("hint: ") +
        "pass --project-description \"<text>\" (or --intake <file>); " +
        "--non-interactive alone still needs one of those");
      return EXIT.USAGE;
    }
  }

  // Which commands AGENTS.md lists (change 0251). A new project is born with
  // the session loop only — `core` — and the rest one `--help` away; the
  // choice is written into config.json, where `upgrade` reads it.
  // The organisation's preset (change 0253), read BEFORE anything is
  // written: a folder that is not one stops the init with nothing scaffolded.
  let preset = null;
  if (flags.has("preset")) {
    try {
      const dir = flagString(flags, "preset");
      if (!dir) throw new Error("--preset needs the preset's folder");
      preset = readPreset(dir);
    } catch (err) {
      console.error(c.red("error:") + ` ${/** @type {Error} */ (err).message}`);
      return 2;
    }
  }
  // The preset's surface is the default when the flag names none: the block
  // is generated once, from the profile the project will keep.
  const surface = flagString(flags, "surface") ?? preset?.config.surface ?? "core";
  if (!SURFACE_PROFILES.includes(surface) || flagGivenWithoutValue(flags, "surface")) {
    console.error(c.red("error:") + ` --surface takes ${SURFACE_PROFILES.join(" or ")}${flagGivenWithoutValue(flags, "surface") ? "" : ` (got "${surface}")`}`);
    return 2;
  }

  let agentSelector = flagString(flags, "agent");
  // Interactive wizard step: when no --agent was given and we are on a real
  // terminal, offer the adapter install instead of silently skipping it —
  // first-run users rarely know the flag exists. Never fires in pipes/CI
  // (no TTY) or under --non-interactive, so scripted init is unchanged.
  if (agentSelector === undefined && !nonInteractive && isInteractive()) {
    const answer = await ask(
      `Install an agent adapter? (${SUPPORTED_AGENTS.join("/")}/all/none)`,
      { defaultValue: "none" },
    );
    if (answer && answer !== "none") agentSelector = answer;
  }
  const fromPath = flagString(flags, "from");
  const agentsMdPath = path.join(projectRoot, "AGENTS.md");
  const doctrinaDir = path.join(projectRoot, ".doctrina");

  if (!force && (exists(agentsMdPath) || exists(doctrinaDir))) {
    console.error(c.red("error:") + " AGENTS.md or .doctrina/ already exists at this path");
    console.error(c.gray("hint: ") +
      "to add an agent adapter use `doctrina adapter add <name>` (additive); " +
      "to re-scaffold, pass --force");
    return 1;
  }

  // Resolve --from conventions source if supplied.
  let fromAgentsContent = null;
  let fromProductContent = null;
  if (fromPath) {
    const fromAbs = path.resolve(projectRoot, fromPath);
    if (!isDir(fromAbs)) {
      console.error(c.red("error:") + ` --from path is not a directory: ${fromPath}`);
      return 1;
    }
    const fromAgents = path.join(fromAbs, "AGENTS.md");
    const fromProduct = path.join(fromAbs, ".doctrina", "product.md");
    if (isFile(fromAgents)) fromAgentsContent = read(fromAgents);
    if (isFile(fromProduct)) fromProductContent = read(fromProduct);
    if (!fromAgentsContent && !fromProductContent) {
      console.error(c.yellow("warn:") + ` no AGENTS.md or .doctrina/product.md found at ${fromPath}, proceeding with defaults`);
    }
  }

  const templatesDir = locateTemplatesDir();
  const tokens = {
    PROJECT_NAME: projectName,
    PROJECT_DESCRIPTION: description,
    DATE: date,
    AGENTS_MD_PATH: "AGENTS.md",
    // Stamp the framework version into the scaffolded index.json. init writes
    // it straight from the template (bypassing idx.save), so the token is the
    // stamp point here. (3.6)
    FRAMEWORK_VERSION: cliVersion(),
    // How the agent hooks run Doctrina, from where this CLI is installed (change 0269).
    DOCTRINA_RUN: doctrinaRunner(projectRoot),
  };

  // Root AGENTS.md — with optional --from base content prepended. The
  // doctrina:surface block is regenerated from the installed catalog at init
  // time, so a freshly scaffolded hub can never document a stale surface even
  // if the static template lags a release (ADR 0015).
  const agentsTemplatePath = path.join(templatesDir, "AGENTS.md.template");
  const agentsTemplateBody = read(agentsTemplatePath);
  const projectAgents = refreshSurfaceBlock(substitute(agentsTemplateBody, tokens), surface);

  // --force used to mean "overwrite everything", which made it a content
  // shredder: the only way to add an adapter to an existing project was
  // `init --agent X --force`, and that replaced AGENTS.md and product.md
  // with blank templates — every hand-authored rule and the whole product
  // definition, gone, exit 0, no warning (audit item C1).
  //
  // --force now re-scaffolds only what is still pristine. Overwriting
  // AUTHORED content takes a second, explicit opt-in, because no flag whose
  // documented meaning is "overwrite existing files" should be able to
  // destroy the two documents the framework calls its sources of truth.
  const overwriteContent = flagBool(flags, "overwrite-content", false);
  if (force && !overwriteContent) {
    const productTemplate = loadProductTemplate(templatesDir);
    const authored = [];
    if (isFile(agentsMdPath) && isAuthored(read(agentsMdPath), agentsTemplateBody)) {
      authored.push("AGENTS.md");
    }
    const productPath = path.join(doctrinaDir, "product.md");
    if (productTemplate !== null && isFile(productPath) && isAuthored(read(productPath), productTemplate)) {
      authored.push(".doctrina/product.md");
    }
    if (authored.length > 0) {
      console.error(c.red("error:") + " --force would overwrite content you wrote:");
      for (const f of authored) console.error(`  - ${f}`);
      console.error("");
      console.error(c.gray("hint: ") + "to add an agent adapter, use the additive command instead:");
      console.error(`    ${c.cyan("doctrina adapter add <name>")}`);
      console.error(c.gray("If you really mean to discard the content above, re-run with ") +
        c.cyan("--overwrite-content") + c.gray("."));
      return 1;
    }
  }
  const finalAgents = fromAgentsContent
    ? fromAgentsContent.replace(/\n+$/, "") + "\n\n---\n\n## Project-specific\n\n" + projectAgents
    : projectAgents;
  write(agentsMdPath, finalAgents, { force });
  console.log(c.green("created") + ` ${relPath(projectRoot, agentsMdPath)}` + (fromAgentsContent ? " (with --from base)" : ""));
  const finalLines = finalAgents.split("\n").length;
  if (finalLines > 150) {
    console.log(c.yellow("warn:") + ` AGENTS.md is ${finalLines} lines (>150 soft cap); consider trimming the base`);
  }

  // .doctrina/ skeleton
  const skeleton = loadTemplateTree(templatesDir, "doctrina");
  for (const entry of skeleton) {
    // Inject --from product.md vision if present
    if (fromProductContent && entry.relativePath === "product.md.template") {
      const visionMatch = fromProductContent.match(/##\s+Vision\b[\s\S]*?(?=\n##\s|$)/);
      const visionBlock = visionMatch ? visionMatch[0].trim() : fromProductContent.trim();
      const projectBody = substitute(entry.body, tokens);
      const merged = `# ${projectName} — Product\n\n## Conventions base (from ${fromPath})\n\n${visionBlock}\n\n---\n\n${projectBody.replace(/^#[^\n]*\n+/, "")}`;
      const dest = path.join(doctrinaDir, "product.md");
      write(dest, merged, { force });
      console.log(c.green("created") + ` ${relPath(projectRoot, dest)} (with --from base)`);
      continue;
    }
    // index.json is written from the ONE schema definition
    // (`lib/index-json.js`), not from a template that could drift from it.
    // A template copy is how a project came to be born already needing a
    // scaffold update: `contracts` was added to what `templates check`
    // requires and not to what `init` wrote (audit item C5).
    if (entry.relativePath === "index.json.template") {
      const dest = path.join(doctrinaDir, "index.json");
      const fresh = idx.blank(projectName, date);
      write(dest, JSON.stringify(fresh, null, 2) + "\n", { force });
      console.log(c.green("created") + ` ${relPath(projectRoot, dest)}`);
      continue;
    }
    const written = materialiseEntry(entry, doctrinaDir, tokens, { force });
    console.log(c.green("created") + ` ${relPath(projectRoot, written)}`);
  }

  // config.json, written from the module that READS it (lib/config.js) for
  // the same reason index.json is written from its schema: a template copy
  // is how a project is born already needing a scaffold update. Before this
  // the file was created by nothing, named in no surface block and reported
  // by no command — it existed only for someone who had read the source, and
  // a pt-BR project sat permanently red under `clarify` with no clue why.
  {
    const dest = path.join(doctrinaDir, "config.json");
    if (!isFile(dest) || force) {
      write(dest, scaffoldConfig({ surface }), { force });
      console.log(c.green("created") + ` ${relPath(projectRoot, dest)}`);
    }
  }

  // The preset, over the scaffold: what it adds is indexed with the rest.
  if (preset) {
    const plan = planPreset(projectRoot, preset);
    applyPreset(projectRoot, preset, plan);
    for (const line of describePreset(preset, plan, true)) console.log(line);
    const derived = deriveIndex(projectRoot, idx.load(projectRoot));
    derived.last_updated = date;
    idx.save(projectRoot, derived);
  }

  // Adapters
  if (agentSelector) {
    const agents = agentSelector === "all" ? SUPPORTED_AGENTS : [agentSelector];
    for (const agent of agents) {
      if (!SUPPORTED_AGENTS.includes(agent)) {
        console.error(c.yellow("warn:") + ` unknown agent "${agent}", skipping`);
        continue;
      }
      installAdapter(templatesDir, projectRoot, agent, tokens, { force });
    }
  }

  if (intakeBody) {
    const intakePath = writeIntakeFile(projectRoot, {
      body: intakeBody,
      source: intakeSource,
      projectName,
      date,
      force,
    });
    console.log(c.green("created") + ` ${relPath(projectRoot, intakePath)}`);
  }

  console.log("");
  console.log(c.bold("Doctrina initialised."));
  if (intakeFromTty) {
    // A person at a terminal gets the one instruction, not the agent's
    // playbook: the agent reprints it with `doctrina intake`.
    for (const line of nextStepAfterInit("tty")) console.log(line);
  } else if (intakeBody) {
    console.log(`Next: execute the bootstrap playbook below — it converts the intake into`);
    console.log(`${c.cyan(".doctrina/product.md")} and capability specs. Any AGENTS.md-aware agent`);
    console.log(`runs it on its own; reprint anytime with ${c.cyan("doctrina intake")}.`);
    console.log("");
    warnIfThinIntake(intakeBody);
    printBootstrapPlaybook(projectRoot);
  } else {
    let hasCode = false;
    // Code means source files, not a manifest (field report P12: a lone
    // package.json in an empty repository was told to absorb its code).
    try { const inv = inventory(projectRoot); hasCode = !holdsNoCode(inv) && inv.languages.length > 0; } catch { /* no inventory, no claim */ }
    for (const line of nextStepAfterInit(null, { hasCode })) console.log(line);
  }
  return 0;
}

// The RAW product.md template (tokens unsubstituted), or null when it
// cannot be located — in which case the authored check errs toward
// refusing nothing rather than guessing.
function loadProductTemplate(templatesDir) {
  const p = path.join(templatesDir, "doctrina", "product.md.template");
  if (!isFile(p)) return null;
  return read(p);
}

// Does this file carry content someone wrote, as opposed to the pristine
// scaffold?
//
// Compared by SHAPE against the raw template, not against a rendered copy:
// a re-init under a different --project-name substitutes different values
// into the same scaffold, and comparing rendered text would read that as
// authorship and refuse a legitimate re-scaffold. Each `{{TOKEN}}` becomes
// a wildcard, so any project name matches while any added prose does not.
// Volatile and CLI-owned regions are dropped from both sides first: the
// date line changes on its own and the doctrina:surface block is
// regenerated by `upgrade`, so neither is evidence of authorship.
function isAuthored(existing, rawTemplate) {
  const body = normaliseScaffold(existing);
  const shape = normaliseScaffold(rawTemplate)
    .split(/\{\{[A-Z0-9_]+\}\}/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("[\\s\\S]*?");
  return !new RegExp(`^${shape}$`).test(body);
}

function normaliseScaffold(text) {
  return text
    .replace(/\r\n/g, "\n")
    // Both CLI-owned blocks are generated, not authored: the surface block
    // is regenerated by `upgrade`, and the changed block is version-specific
    // and written at init. Neither is evidence that a human touched the file.
    .replace(/<!--\s*doctrina:surface:begin[\s\S]*?doctrina:surface:end\s*-->/g, "")
    .replace(/<!--\s*doctrina:changed:begin[\s\S]*?doctrina:changed:end\s*-->/g, "")
    .split("\n")
    .filter((line) => !/^\*\*Last updated:\*\*|^-\s+\*\*Date:\*\*/.test(line.trim()))
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n")
    // Removing a generated block leaves the blank lines that surrounded it,
    // and how many depends on where it was inserted. Collapse runs so the
    // shape comparison is about CONTENT, not about spacing the CLI itself
    // produced.
    .replace(/\n{2,}/g, "\n\n")
    .trim();
}

// Replace the template's doctrina:surface span with the one generated from
// the running CLI's catalog; pass the text through untouched when the
// template carries no markers (older custom templates).
function refreshSurfaceBlock(text, profile = "full") {
  const block = findSurfaceBlock(text);
  if (!block) return text;
  let out = text.slice(0, block.start) + surfaceBlock(profile) + text.slice(block.end);

  // The agent-facing changelog is version-specific, so it is GENERATED at
  // init like the surface block — not carried in the template. Writing it
  // here is what keeps a fresh project from being born already needing a
  // `templates update`, the same invariant C5 established for index.json.
  const changed = agentChangelogBlock(cliVersion());
  const existing = findAgentChangelogBlock(out);
  if (existing) {
    out = out.slice(0, existing.start) + changed + out.slice(existing.end);
  } else if (changed) {
    const sb = findSurfaceBlock(out);
    if (sb) out = out.slice(0, sb.end) + "\n\n" + changed + out.slice(sb.end);
  }
  return out;
}

// First non-empty line of the intake, stripped of Markdown heading marks
// and clipped, as the one-line description token for the templates.
function firstLineSummary(text) {
  const line = text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
  const cleaned = line.replace(/^#+\s*/, "").trim();
  return cleaned.length > 120 ? cleaned.slice(0, 117).trimEnd() + "..." : cleaned;
}

function installAdapter(templatesDir, projectRoot, agent, tokens, opts) {
  const tree = loadTemplateTree(templatesDir, path.join("adapters", agent));
  for (const entry of tree) {
    if (entry.relativePath === "README.md") continue;
    const adapterTokens = {
      ...tokens,
      AGENTS_MD_PATH: adapterAgentsMdRelativePath(entry.relativePath),
    };
    // A shared settings file the project already has (`.claude/settings.json`)
    // is merged, never overwritten (change 0211) — the same rule `adapter add`
    // follows, so `init` in an existing repository keeps the user's keys.
    const dest = path.join(projectRoot, entry.relativePath.replace(/\.template$/, ""));
    if (dest.endsWith(".json") && isFile(dest)) {
      try {
        const ours = JSON.parse(substitute(entry.body, adapterTokens));
        const merged = mergeJson(retireDoctrinaHooks(JSON.parse(read(dest)), ours), ours);
        write(dest, JSON.stringify(merged, null, 2) + "\n", { force: true });
        console.log(c.green(`adapter[${agent}]`) + ` ${relPath(projectRoot, dest)} (merged)`);
      } catch {
        console.log(c.yellow(`adapter[${agent}]`) + ` ${relPath(projectRoot, dest)} left alone (not valid JSON)`);
      }
      continue;
    }
    const written = materialiseEntry(entry, projectRoot, adapterTokens, opts);
    console.log(c.green(`adapter[${agent}]`) + ` ${relPath(projectRoot, written)}`);
  }
}

function adapterAgentsMdRelativePath(relativePath) {
  const cleaned = relativePath.replace(/\.template$/, "");
  const depth = cleaned.split("/").length - 1;
  return depth === 0 ? "AGENTS.md" : "../".repeat(depth) + "AGENTS.md";
}

export const help = `
Usage: doctrina init [options]

Scaffold AGENTS.md and the .doctrina/ skeleton in the current directory.

Options:
  --project-name <name>          Override the project name (default: basename of cwd)
  --project-description <text>   One-sentence description
  --surface core|full            Which commands AGENTS.md lists: core (default) is the session
                                 loop, with the rest deferred to \`doctrina --help\`; full lists
                                 every command. Stored in .doctrina/config.json.
  --preset <dir>                 Lay an organisation's preset over the scaffold: a folder with
                                 preset.json (name, config) and optional templates/, decisions/,
                                 skills/ and verify.json. Additive — see \`doctrina upgrade --preset\`
                                 for a project that already exists.
  --agent <name>                 Install adapter for one agent
                                 (claude|codex|cursor|copilot|gemini|aider|windsurf|continue|amp|devin|factory|jules|kiro|all)
  --intake <file>                Full project description; stored verbatim at .doctrina/intake.md,
                                 used to derive the one-line description when absent, and the
                                 bootstrap playbook is printed inline — no second command
  --intake-text "<text>"         The same, inline, with no file to write first. Mutually
                                 exclusive with --intake; either one written without a value
                                 is a usage error, not a project scaffolded without an intake
  --from <path>                  Local conventions directory; if it contains AGENTS.md and/or
                                 .doctrina/product.md, the content is folded into the new project
  --date <YYYY-MM-DD>            Override the system date
  --force                        Overwrite existing files that are still untouched scaffolds;
                                 also init a second clone of a repository a workspace shadows
  --overwrite-content            With --force, also overwrite an authored AGENTS.md or product.md
  --non-interactive              Fail instead of prompting for missing values
`;
