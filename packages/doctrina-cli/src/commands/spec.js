// @ts-check
import path from "node:path";
import process from "node:process";
import { readdirSync } from "node:fs";
import { exists, isDir, isFile, lineCount, read, relPath, write } from "../lib/fs-ops.js";
import { readTemplate, locateTemplatesDir, substitute } from "../lib/templates.js";
import { specHeader, deriveIndex } from "../lib/scan.js";
import { setHeader, bumpVersion, setCriterionMark, citeCriterion, applyOps, parseOp } from "../lib/spec-ops.js";
import { parseAcceptanceCriteria } from "../lib/criteria.js";
import { checkEars } from "../lib/ears.js";
import { loadConfig } from "../lib/config.js";
import * as idx from "../lib/index-json.js";
import { today } from "../lib/dates.js";
import { flagAll, flagBool, flagString } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { suggest } from "../lib/suggest.js";
import { notADoctrinaProject, EXIT } from "../lib/exit-codes.js";
import { derivedImplementations, implementationMismatch } from "../lib/coverage-model.js";
import { artifactNameError } from "../lib/names.js";
import { isInteractive } from "../lib/prompt.js";
import { declaresHigh } from "../lib/risk-approval.js";

const SUBCOMMANDS = ["new", "list", "set"];

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json", "bug", "force"], string: ["bump", "criterion", "implementation", "status", "version", "realizes", "purpose", "requirement", "source", "risk"] };

export async function run(positional, flags) {
  const sub = positional[0];
  if (!SUBCOMMANDS.includes(sub)) {
    console.error(c.red("error:") + ` unknown spec subcommand "${sub ?? ""}"`);
    const guess = suggest(sub, SUBCOMMANDS);
    console.error(c.gray("hint: ") + (guess
      ? `did you mean \`doctrina spec ${guess}\`?`
      : `available: ${SUBCOMMANDS.join(", ")}`));
    return 2;
  }
  if (sub === "list") return specList();
  if (sub === "set") return specSet(positional.slice(1), flags);

  const capability = positional[1];
  const nameError = artifactNameError(capability, "capability");
  if (nameError) {
    console.error(c.red("error:") + ` ${nameError} (e.g. "core", "templates")`);
    return 2;
  }

  const force = flagBool(flags, "force", false);
  const bug = flagBool(flags, "bug", false);
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  const targetDir = path.join(projectRoot, ".doctrina", "specs", capability);
  const targetPath = path.join(targetDir, "spec.md");
  if (exists(targetPath) && !force) {
    console.error(c.red("error:") + ` ${relPath(projectRoot, targetPath)} already exists (pass --force to overwrite)`);
    return 1;
  }

  const tplName = bug ? "spec-bug.md.template" : "spec.md.template";
  const tpl = readTemplate(projectRoot, tplName);
  const date = today();
  let body = substitute(tpl.body, { CAPABILITY: capability, DATE: date });
  // Content by flag (change 0332): two dogfood runs filled the scaffold by
  // rewriting it with a script. The same ops a delta uses write it here, in
  // memory, before the file exists — all of them or none.
  const purpose = flagString(flags, "purpose");
  const requirements = flagAll(flags, "requirement");
  const criteria = flagAll(flags, "criterion");
  const realizes = flagString(flags, "realizes");
  // Source, Status and Implementation too (change 0336, round 6): four runs
  // inserted **Source:** with sed, and every spec needed a second command
  // for its status.
  const source = flagString(flags, "source");
  const status = flagString(flags, "status");
  const implementation = flagString(flags, "implementation");
  const filled = [];
  if (purpose) filled.push(`replace-section Purpose: ${purpose}`);
  for (const r of requirements) filled.push(`append-requirement ${r}`);
  criteria.forEach((cr, i) => filled.push(i === 0 ? `replace-criterion 1: ${cr}` : `append-criterion ${cr}`));
  if (realizes) filled.push(`set-header Realizes: ${realizes}`);
  if (source) filled.push(`set-header Source: ${sourceValue(source)}`);
  if (status) filled.push(`set-header Status: ${status}`);
  if (implementation) filled.push(`set-header Implementation: ${implementation}`);
  if (filled.length > 0) {
    if (bug) {
      console.error(c.red("error:") + " --purpose, --requirement, --criterion, --realizes, --source, --status and --implementation fill the capability template, not the bug shape — nothing written");
      return EXIT.USAGE;
    }
    const result = applyOps(body, filled.map(parseOp));
    if (result.errors.length > 0) {
      console.error(c.red("error:") + ` ${result.errors.length} of the content flags cannot be written — nothing written:`);
      for (const e of result.errors) console.error(`  - ${e}`);
      console.error(c.gray("hint: ") + "a requirement is \"<section>: <text>\", the section one of ubiquitous, event, state, unwanted, optional");
      return EXIT.USAGE;
    }
    body = result.text;
    // The template's lone "-" under a requirement section the flags left
    // empty is a placeholder; the bootstrap playbook says a section with no
    // requirement keeps no bullet (round 6).
    if (requirements.length > 0) body = dropEmptyRequirementBullets(body);
  }
  // An open change and a spec written outside it (change 0378): the spec of
  // a capability the change adds belongs in its ADDED delta, which the
  // close writes; `spec new` with content wrote it now, and the delta the
  // playbook asked for could no longer apply.
  const changesDir = path.join(projectRoot, ".doctrina", "changes");
  const open = isDir(changesDir) ? readdirSync(changesDir).filter((n) => n !== "archive" && !n.startsWith(".") && isDir(path.join(changesDir, n))) : [];
  if (open.length > 0 && !bug) {
    console.log(c.yellow("note: ") + `${open.length === 1 ? `change ${open[0]} is` : `${open.length} changes are`} open — if ${open.length === 1 ? "it adds" : "one of them adds"} this capability, write it inside the change instead: \`doctrina change delta ${open[0]} ${capability} --requirement … --criterion …\` builds the ADDED delta the close turns into this spec`);
  }
  write(targetPath, body, { force });
  console.log(c.green("created") + ` ${relPath(projectRoot, targetPath)}${bug ? " (bug-spec shape)" : ""}` +
    (tpl.source === "project" ? c.gray(" (project template)") : ""));

  const index = idx.load(projectRoot);
  // Two axes: a fresh capability scaffold is a draft document for a
  // planned capability. Promote `status` to active once it reflects
  // intent; advance `implementation` as code lands (see `doctrina
  // coverage`). Bug specs are a different shape and stay off the
  // implementation axis — only the capability template carries it.
  const entry = {
    id: capability,
    path: `.doctrina/specs/${capability}/spec.md`,
    status: status || (bug ? "active" : "draft"),
    version: "0.1.0",
    last_updated: date,
  };
  if (!bug) entry.implementation = implementation || "planned";
  idx.addSpec(index, entry);
  idx.touch(index, date);
  // Everything a flag wrote (Source, Depends on, Realizes) is read back from
  // the file, so the index never trails the spec it records (change 0336).
  idx.save(projectRoot, filled.length > 0 ? deriveIndex(projectRoot, index) : index);
  console.log(c.green("indexed") + ` spec "${capability}"`);
  if (filled.length > 0) console.log(c.gray(`filled  ${[purpose && "Purpose", requirements.length && `${requirements.length} requirement${requirements.length === 1 ? "" : "s"}`, criteria.length && `${criteria.length} criteri${criteria.length === 1 ? "on" : "a"}`, realizes && "Realizes", source && "Source", status && "Status", implementation && "Implementation"].filter(Boolean).join(", ")}`));
  // The EARS check, said now (change 0336, round 6): a requirement written
  // without its modal surfaced at the next validate, as fourteen warnings.
  for (const f of requirements.length > 0 ? checkEars(body, { language: loadConfig(projectRoot).language ?? null }) : []) {
    console.log(c.yellow("! ") + `.doctrina/specs/${capability}/spec.md:${f.line} ${f.message}`);
  }
  return 0;
}

function specList() {
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  const specsDir = path.join(projectRoot, ".doctrina", "specs");
  const rows = [];
  if (isDir(specsDir)) {
    for (const cap of readdirSync(specsDir).sort()) {
      const p = path.join(specsDir, cap, "spec.md");
      if (!isFile(p)) continue;
      const text = read(p);
      // Show only the leading state word of Implementation, dropping any
      // explanatory note after it ("planned — deferred" -> "planned").
      const implRaw = specHeader(text, "Implementation");
      rows.push({
        id: cap,
        version: specHeader(text, "Version") ?? "—",
        status: specHeader(text, "Status") ?? "active",
        impl: implRaw ? implRaw.trim().split(/[\s—-]+/)[0] : "—",
        lines: lineCount(p),
        updated: specHeader(text, "Last updated") ?? "—",
      });
    }
  }
  if (rows.length === 0) {
    console.log(c.gray("no specs found in .doctrina/specs/"));
    return 0;
  }
  console.log(c.bold("Specs:") + c.gray("  (status = document, impl = capability)"));
  console.log("");
  for (const r of rows) {
    console.log(`  ${c.cyan(r.id.padEnd(20))} ${r.version.padEnd(8)} ${r.status.padEnd(10)} ${r.impl.padEnd(12)} ${String(r.lines).padStart(4)} lines  ${r.updated}`);
  }
  console.log("");
  console.log(c.gray(`${rows.length} spec${rows.length === 1 ? "" : "s"}`));
  return 0;
}

// Edit a spec's bookkeeping headers (and a criterion mark) and resync the
// index in one step — the inverse drift footgun the review hit (G8): a manual
// "bump the version in the spec, then bump it again in index.json" lockstep.
// Reuses the same structured ops as `change apply` (ADR 0007), so the header
// and the index can never diverge after a `spec set`.
function specSet(args, flags) {
  const capability = args[0];
  if (!capability || !/^[a-z][a-z0-9-]*$/.test(capability)) {
    console.error(c.red("error:") + " spec set requires a <capability> (lowercase letters, digits, hyphens)");
    return 2;
  }
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  const specPath = path.join(projectRoot, ".doctrina", "specs", capability, "spec.md");
  if (!isFile(specPath)) {
    console.error(c.red("error:") + ` no spec at ${relPath(projectRoot, specPath)} (create it with \`doctrina spec new ${capability}\`)`);
    return EXIT.USAGE;
  }

  const impl = flagString(flags, "implementation");
  const status = flagString(flags, "status");
  const bump = flagString(flags, "bump");
  const versionExplicit = flagString(flags, "version");
  // Every --criterion, in order (change 0343: only the last was applied).
  const criteria = flagAll(flags, "criterion");
  const criterion = criteria.length > 0 ? criteria : undefined;
  // The Realizes header through the CLI (change 0287): agents edited it by
  // hand — and met the index drift error right after.
  const realizes = flagString(flags, "realizes");
  const source = flagString(flags, "source");
  // --risk (change 0366): high asks for a person's approval of every change
  // that touches the capability; declared, never inferred.
  const risk = flagString(flags, "risk");
  if (impl === undefined && status === undefined && bump === undefined && versionExplicit === undefined && criterion === undefined && realizes === undefined && source === undefined && risk === undefined) {
    console.error(c.red("error:") + " spec set needs at least one of --implementation, --status, --realizes, --source, --risk, --bump, --version, --criterion");
    console.error(c.gray("hint: ") + `example: doctrina spec set ${capability} --implementation "verified — \`src/x.js\`" --bump minor`);
    return 2;
  }

  let text = read(specPath);
  // Raising a risk is anyone's; lowering one lifts the approval of every
  // change that touches the capability (change 0395), so a person does it.
  const lowers = risk !== undefined && String(risk).trim().toLowerCase() === "normal" && declaresHigh(text);
  if (lowers && !isInteractive()) {
    console.error(c.red("error:") + ` ${capability} is Risk: high, and lowering it is a person's decision: it runs only in an interactive terminal — nothing was written`);
    console.error(c.gray("hint: ") + `an agent stops here and tells the person, who runs \`doctrina spec set ${capability} --risk normal\``);
    return EXIT.PRECONDITION;
  }
  const applied = [];
  const errors = [];
  // An error names what to correct: the INVOCATION (a value out of domain, a
  // criterion that does not exist, a malformed flag) or the SPEC (a header
  // or section it lacks). Only the second is fixed by editing the work.
  const refused = (msg) => errors.push({ msg, argument: true });
  const apply = (res) => {
    if (res.error) errors.push({ msg: res.error, argument: res.cause === "argument" });
    else { text = res.text; applied.push(res.summary); }
  };
  // Order: headers, criteria, Implementation, version — independent edits,
  // all or none (a failed op leaves the spec untouched, like `change apply`).
  if (status !== undefined) apply(setHeader(text, "Status", status));
  if (realizes !== undefined) {
    if (String(realizes).trim() === "") refused(`--realizes needs anchors ("SC1, SC2") or "n/a — <why>"`);
    else apply(setHeader(text, "Realizes", String(realizes).trim()));
  }
  // --source (change 0336): the header a spec claims its code with; created
  // when the spec has none, as a delta's set-header does.
  if (source !== undefined) {
    if (String(source).trim() === "") refused(`--source needs the paths or globs of the code ("src/billing/**, test/billing.test.js")`);
    else apply(setHeader(text, "Source", sourceValue(String(source)), { create: true }));
  }
  if (risk !== undefined) {
    if (!["high", "normal"].includes(String(risk).trim().toLowerCase())) refused(`--risk is high or normal (got "${risk}")`);
    else apply(setHeader(text, "Risk", String(risk).trim().toLowerCase(), { create: true }));
  }
  // Criteria before Implementation (change 0343): `--implementation auto`
  // derives from the criteria as this call leaves them, and the summary
  // reads in the order the edits were made.
  for (const one of criteria) {
    const m = String(one).match(/^(\d+)\s*:\s*([^:]+?)\s*(?::\s*(.+))?$/);
    if (!m) refused(`--criterion needs "<n>:<mark>" (got "${one}")`);
    else {
      const n = Number(m[1]);
      const mark = m[2].replace(/^\[|\]$/g, "").trim().toLowerCase();
      const paths = (m[3] ?? "").split(",").map((p) => p.trim()).filter(Boolean);
      // [verified] with nothing behind it is the self-certification every
      // gate here refuses (change 0302): an agent flipped a mark to get a
      // close through, and coverage then failed it anyway.
      const row = parseAcceptanceCriteria(text).find((r) => r.n === n);
      // Only a path in backticks is a citation coverage reads (change 0343):
      // "verified by test/a.test.js" passed here and failed the coverage.
      const cited = row ? row.proofPaths.length > 0 : false;
      if (mark === "verified" && row && !cited && paths.length === 0) {
        const bare = row && /\bverified by\b/i.test(row.body) ? " — its \"verified by\" names no path in backticks, which coverage does not read" : "";
        refused(`criterion #${n} cites no proof${bare}, and [verified] says a test proves it — name the test: --criterion "${n}:verified:<path to the test>" (it quotes the path in backticks, or appends "— verified by \`<path>\`")`);
      } else {
        apply(setCriterionMark(text, n, m[2].trim()));
        if (paths.length > 0) apply(citeCriterion(text, n, paths));
      }
    }
  }

  if (impl !== undefined) {
    // `--implementation auto` reads the value off the coverage arithmetic
    // instead of the author's memory (audit finding F10): coverage already
    // knows how many of this spec's criteria cite proof that resolves, and
    // that is the definition of "verified". A spec with no acceptance
    // criteria has nothing to derive from, so `auto` refuses rather than
    // guessing — the spec is left untouched, like any other failed op.
    if (String(impl).trim().toLowerCase() === "auto") {
      const derivedValue = derivedImplementations(projectRoot, { only: new Set([capability]), texts: new Map([[capability, text]]) })
        .get(capability)?.derived;
      if (!derivedValue) {
        errors.push({ msg: `--implementation auto needs acceptance criteria to derive from; ${capability} declares none`, argument: false });
      } else {
        // An active spec with nothing proven derives "planned", which the
        // next validate warns about as an inventory claim (change 0296):
        // the note says why, so the advice does not contradict the check.
        const status = (specHeader(text, "Status") ?? "").trim().toLowerCase();
        apply(setHeader(text, "Implementation", derivedValue === "planned" && status === "active"
          ? "planned — no acceptance criterion is proven yet (`doctrina coverage`)"
          : derivedValue));
      }
    } else {
      apply(setHeader(text, "Implementation", impl));
    }
  }
  if (bump !== undefined) {
    if (!["major", "minor", "patch"].includes(bump)) refused(`--bump needs major|minor|patch (got "${bump}")`);
    else apply(bumpVersion(text, bump));
  }
  if (versionExplicit !== undefined) {
    if (!/^\d+\.\d+\.\d+$/.test(versionExplicit)) refused(`--version needs semver X.Y.Z (got "${versionExplicit}")`);
    else apply(setHeader(text, "Version", versionExplicit));
  }
  if (errors.length > 0) {
    console.error(c.red("error:") + ` ${errors.length} operation error${errors.length === 1 ? "" : "s"} — spec left untouched:`);
    for (const e of errors) console.error(`  - ${e.msg}`);
    // Retrying an invocation error unchanged never succeeds (ADR 0018), so
    // one in the list is enough to answer USAGE.
    return errors.some((e) => e.argument) ? EXIT.USAGE : EXIT.GATE;
  }

  // Stamp Last updated when the header exists (best-effort, never an error).
  const date = today();
  const lu = setHeader(text, "Last updated", date);
  if (!lu.error) text = lu.text;

  write(specPath, text, { force: true });
  console.log(c.green("updated") + ` ${relPath(projectRoot, specPath)}`);
  for (const s of applied) console.log(c.gray(`    · ${s}`));

  // Single source of truth: regenerate the index from the now-updated tree so
  // the spec headers and the index can never drift (no manual lockstep — G8).
  const index = idx.load(projectRoot);
  const derived = deriveIndex(projectRoot, index);
  derived.last_updated = date;
  idx.save(projectRoot, derived);
  if (lowers) console.log(c.yellow("note: ") + `an open change still needs its approval until this spec is committed — the higher of the two risks counts`);
  // Echo the SPEC's resulting version, not the framework's — the two look
  // identical in output and the ambiguity was a field-review papercut.
  const specVersion = specHeader(text, "Version") ?? "—";
  console.log(c.green("indexed") + ` spec "${capability}" synced (spec version ${specVersion})`);
  // A criterion moved and the header did not (change 0343, dogfood round
  // 7): say what coverage now supports, and the command that writes it.
  if (criterion !== undefined && impl === undefined) {
    const d = derivedImplementations(projectRoot, { only: new Set([capability]) }).get(capability);
    const gap = d ? implementationMismatch(specHeader(text, "Implementation"), d.derived) : null;
    if (gap) console.log(c.gray("hint: ") + `Implementation says "${gap.written ?? "—"}", and coverage now supports "${gap.derived}" — \`doctrina spec set ${capability} --implementation auto\``);
  }
  return 0;
}

function ensureDoctrinaProject(projectRoot) {
  if (!exists(path.join(projectRoot, ".doctrina"))) {
    throw notADoctrinaProject();
  }
}

export const help = `
Usage: doctrina spec <subcommand>

Subcommands:
  new <capability> [--bug] [--force]   Create a capability spec under
                                       .doctrina/specs/<capability>/spec.md
                                       and index it; --purpose,
                                       --requirement, --criterion,
                                       --realizes, --source, --status and
                                       --implementation write its content.
  list                                 One line per spec: id, version,
                                       status, line count, last updated.
                                       Read-only.
  set <capability> [opts]              Edit a spec's headers / a criterion
                                       mark and resync the index in one step
                                       (no manual lockstep bump — G8).

Options:
  --bug                  Scaffold the bug-shape template (current / expected /
                         unchanged behaviour) instead of the EARS capability spec.
  --force                Overwrite an existing spec (with \`new\`).
  --purpose "<text>"     With \`new\`: write the Purpose paragraph.
  --requirement "<section>: <text>"
                         With \`new\` (repeatable): add an EARS requirement;
                         section is ubiquitous, event, state, unwanted or
                         optional, each in its shape: "event: When <trigger>,
                         the system shall …", "unwanted: The system shall
                         not …" (pt: "Quando …, o sistema deve …", "O
                         sistema não deve …").
  --criterion "<text>"   With \`new\` (repeatable): add an acceptance criterion
                         ("[unverified] <signal>" until a test proves it).
                         With \`set\` it is "<n>:<mark>[:<path>]" instead.
  --implementation "..." With \`new\` or \`set\`: set the Implementation header.
  --status "..."         With \`new\` or \`set\`: set the Status header.
  --source "<paths>"     With \`new\` or \`set\`: set the Source header — the code
                         the spec owns ("src/billing/**, test/billing.test.js";
                         each is written in backticks; created when absent).
  --realizes "..."       With \`new\` or \`set\`: set the Realizes header — the product.md
                         anchors it delivers ("SC1, SC2"), or "n/a — <why>".
  --risk high|normal     With \`set\`: declare the capability's risk; with high,
                         every change that touches it needs a person's
                         \`doctrina change approve <id>\` (created when absent).
                         Lowering it runs only in an interactive terminal.
  --bump major|minor|patch  With \`set\`: bump the spec Version.
  --version X.Y.Z        With \`set\`: set the spec Version explicitly
                         (the output echoes the SPEC version, not the CLI's).
  --criterion "<n>:<mark>[:<path,...>]"
                         With \`set\`: set criterion n's [mark]
                         (e.g. --criterion "2:verified"). [verified] needs a
                         cited proof: name the test after a second colon and
                         it appends "— verified by \`<path>\`"
                         (--criterion "2:verified:test/x.test.js").
`;

/**
 * A Source value as the headers carry it: each path or glob in backticks,
 * comma-separated (change 0336). A comma inside braces belongs to the glob.
 * @param {string} raw
 */
function sourceValue(raw) {
  const out = [];
  let cur = "";
  let depth = 0;
  for (const ch of raw) {
    if (ch === "{") depth += 1;
    else if (ch === "}") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((g) => g.trim().replace(/^`|`$/g, "")).filter(Boolean).map((g) => `\`${g}\``).join(", ");
}

/**
 * Remove the template's lone "-" bullet from each EARS subsection that holds
 * nothing else.
 * @param {string} text
 */
function dropEmptyRequirementBullets(text) {
  const lines = text.split("\n");
  let inReq = false;
  const out = [];
  for (const line of lines) {
    if (/^##\s/.test(line)) inReq = /^##\s+Requirements\b/i.test(line);
    if (inReq && /^-\s*$/.test(line)) continue;
    out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}
