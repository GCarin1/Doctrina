// @ts-check
// Scaffolding a change folder.
//
// `work` opens a change as its first act and called into `commands/change.js`
// to do it (audit finding F7). Creating the folder is an OPERATION over the
// tree, not a rendering of the `change` command, so both entry points perform
// it from here.
import { earsPositions, newEarsFindings, staleProse, suspiciousSwaps } from "./delta-advice.js";
import { parseAcceptanceCriteria, isVerified } from "./criteria.js";
import { loadConfig } from "./config.js";
import path from "node:path";
import process from "node:process";
import { eolOf, exists, isDir, isFile, lineCount, mkdirp, move, read, relPath, remove, walk, withEol, write } from "./fs-ops.js";
import { locateTemplatesDir, loadTemplateTree, materialiseEntry, readTemplate } from "./templates.js";
import * as idx from "./index-json.js";
import { today } from "./dates.js";
import { flagBool, flagString } from "./args.js";
import { c } from "./colors.js";
import { ensureDoctrinaProject, isChangeId, resolveWithinProject } from "./project.js";
import { changeEntry } from "./scan.js";
import { withProjectLock } from "./lock.js";
import { parseOp, insertOps, extractOps, applyOps, templateLeftovers } from "./spec-ops.js";
import { parseCapabilityFromDelta, parseOperation } from "./doc-model.js";
import { substitute } from "./templates.js";
import { EXIT } from "./exit-codes.js";
export function changeNew(args, flags) {
  const id = args[0];
  const title = args.slice(1).join(" ").trim();
  if (!id) {
    console.error(c.red("error:") + " change new requires <id> and \"<title>\"");
    return 2;
  }
  if (!title) {
    console.error(c.red("error:") + " change new requires a title (quote it if it contains spaces)");
    return 2;
  }
  // The id names a DIRECTORY, so it obeys the same grammar every other
  // authoring command enforces on its argument (third audit, finding 1).
  // Without this `change new ../../../elsewhere/evil` scaffolded outside the
  // project, and `0003-com espaco` was accepted here and then carried by
  // `validate`, `index rebuild` and `next` as a legitimate id.
  if (!isChangeId(id)) {
    console.error(c.red("error:") + ` invalid change id "${id}" (lowercase letters, digits, hyphens)`);
    console.error(c.gray("hint: ") + "ids look like `0042-short-slug`; `doctrina work \"<prompt>\"` derives one for you");
    return 2;
  }

  const force = flagBool(flags, "force", false);
  // A chore is a spec-less change (infra / docs / build / migration) — review
  // G9. It runs the full proposal → apply → archive → ledger lifecycle (so the
  // history shows it) without forcing a fake spec delta. The empty specs/ dir
  // is kept so `change apply`'s zero-delta path flips it to applied unchanged.
  const chore = flagBool(flags, "chore", false) || flagBool(flags, "no-spec", false);
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  // Belt and braces: the grammar above already refuses a traversing id, and
  // this holds if a future caller reaches this line another way.
  const changeDir = resolveWithinProject(projectRoot, ".doctrina", "changes", id);
  if (exists(changeDir) && !force) {
    console.error(c.red("error:") + ` change "${id}" already exists at ${relPath(projectRoot, changeDir)}`);
    return 1;
  }

  const templatesDir = locateTemplatesDir();
  const date = today();
  const tokens = { CHANGE_ID: id, CHANGE_TITLE: title, DATE: date, CAPABILITY: "" };

  // design.md is opt-in (--design): in practice it scaffolded on every change
  // and stayed empty — nine changes out of nine in the 0.11.0 field review. A
  // change that needs a design doc asks for one; the rest stop carrying a
  // blank file through apply/archive/ledger.
  const wantDesign = flagBool(flags, "design", false);
  const tree = loadTemplateTree(templatesDir, "change");
  for (const entry of tree) {
    if (entry.relativePath === "spec-delta.md.template") continue;
    if (entry.relativePath === "design.md.template" && !wantDesign) continue;
    const written = materialiseEntry(entry, changeDir, tokens, { force });
    console.log(c.green("created") + ` ${relPath(projectRoot, written)}`);
  }
  // No empty `specs/` here (change 0081). The directory used to be created
  // unconditionally as somewhere "ready" for deltas, and when the CLI could
  // not name a capability — a new prompt, a project whose specs do not match
  // — nothing was ever written into it. An empty directory is not an absence:
  // it says deltas live here, or lived here, and the next reader spends
  // attention checking. The delta writer creates its own path when there is
  // a delta to put in it.

  // Stamp the proposal so a chore is honest in the artifact, not just the CLI.
  if (chore) {
    const proposalPath = path.join(changeDir, "proposal.md");
    if (exists(proposalPath)) {
      const txt = read(proposalPath);
      const updated = txt.replace(/^(-\s+\*\*Affects specs:\*\*).*$/m, "$1 (none — chore)");
      if (updated !== txt) write(proposalPath, updated, { force: true });
    }
  }

  // Derive the entry from the proposal on disk rather than assembling one
  // here: a field the deriver knows about and this writer does not is index
  // drift the moment the change is opened (change 0076 — that is exactly what
  // `lane` did). One constructor, in `scan.js`, for one record shape.
  reindexChange(projectRoot, id, date);

  console.log("");
  if (chore) {
    // A chore is still a change: it closes through the one definition of
    // done, not a hand-run apply and archive (change 0180).
    console.log(c.bold("Chore opened.") + " No spec deltas expected — implement, check the tasks, then " +
      c.cyan(`doctrina close ${id}`) + ".");
  } else {
    console.log(c.bold("Change opened.") + " Add spec deltas under " +
      c.cyan(`.doctrina/changes/${id}/specs/<capability>/delta.md`));
  }
  return 0;
}

/**
 * Register — or re-derive — one open change's index entry from its proposal.
 *
 * `work` writes the proposal in two passes: `changeNew` scaffolds it, then the
 * command stamps the lane it classified and the specs it pinned. Indexing at
 * the end of the FIRST pass reads a proposal that is not finished yet, which
 * is why every `doctrina work` used to be followed by a `validate` error and
 * an `index rebuild` nobody asked for. Calling this again after the stamping
 * costs one file write and makes the tree honest on the next command.
 *
 * @param {string} projectRoot
 * @param {string} id    The change id (its directory name).
 * @param {string} [date] Fallback for a proposal carrying no Date header.
 */
export function reindexChange(projectRoot, id, date = today()) {
  // Read, change, save: under the lock, or another command's entry written
  // in between is saved over. `work` indexed its change after releasing the
  // lock it opened it under, and one of eight parallel `work` vanished from
  // the index on a loaded machine (the entry, not the folder).
  withProjectLock(projectRoot, () => {
    const proposalPath = path.join(projectRoot, ".doctrina", "changes", id, "proposal.md");
    const proposal = isFile(proposalPath) ? read(proposalPath) : "";
    const index = idx.load(projectRoot);
    const prev = index.artifacts.changes.find((ch) => ch.id === id) ?? null;
    index.artifacts.changes = index.artifacts.changes.filter((ch) => ch.id !== id);
    index.artifacts.changes.push(changeEntry(proposal, id, prev, date));
    idx.touch(index, date);
    idx.save(projectRoot, index);
  });
}

/**
 * Add op lines to a change's MODIFIED delta for one capability (change 0205).
 *
 * A field review of 0.17 asked for "a command to add a requirement and a
 * criterion without writing the ops blocks by hand". The grammar is
 * `apply`'s (ADR 0021): every line is parsed by the same parser, and the
 * whole block — what was there plus what is added — is dry-run against the
 * current spec before anything is written, so an op that would not apply is
 * refused now rather than at the close. Creates the delta from the template
 * when the change has none for the capability yet; a second `bump-version`
 * replaces the first instead of bumping twice.
 *
 * @param {string} projectRoot
 * @param {string} id          change id (already refused/resolved by the caller)
 * @param {string} capability
 * @param {string[]} lines     op lines, one operation each
 * @returns {{ code: number, error?: string, hint?: string, details?: string[],
 *             deltaRel?: string, created?: boolean, block?: string[],
 *             advice?: { ears: { message: string, text: string, line: number, section?: string, n?: number }[], stale: { line: number, section: string, token: string, text: string }[], swaps?: { verb: string, label: string, old: string, now: string }[], proofs?: { n: number, path: string | null }[] },
 *             replaced?: { verb: string, label: string, old: string, now: string }[], numbers?: string[] }}
 */
export function addDeltaOps(projectRoot, id, capability, lines) {
  if (lines.length === 0) {
    return { code: EXIT.USAGE, error: "nothing to add",
      hint: "pass --requirement \"<section>: <text>\", --criterion \"<text>\", --property \"<text>\", --bump <level> or an op line" };
  }
  const bad = lines.map((l) => ({ l, op: parseOp(l) })).filter((x) => x.op.error);
  if (bad.length > 0) {
    return { code: EXIT.USAGE, error: "not an operation `apply` can read", details: bad.map((x) => String(x.op.error)) };
  }
  const specPath = path.join(projectRoot, ".doctrina", "specs", capability, "spec.md");
  if (!isFile(specPath)) return addToNewCapability(projectRoot, id, capability, lines);
  const deltaPath = path.join(projectRoot, ".doctrina", "changes", id, "specs", capability, "delta.md");
  const created = !isFile(deltaPath);
  let text;
  if (created) {
    const tpl = read(path.join(locateTemplatesDir(), "change", "spec-delta.md.template"));
    text = substitute(tpl, { CAPABILITY: capability }).replace(/^\*\*Operation:\*\*.*$/m, "**Operation:** MODIFIED");
  } else {
    text = read(deltaPath);
    const op = parseOperation(text);
    if (op && op !== "MODIFIED") {
      return { code: EXIT.PRECONDITION, error: `${relPath(projectRoot, deltaPath)} is an ${op} delta — ops apply only to a MODIFIED one`,
        hint: op === "ADDED" ? "write the requirement into the ADDED body itself" : "a REMOVED delta deletes the spec; there is nothing to add to" };
    }
  }
  // Writing ops into the scaffolded delta confirms the capability it was
  // guessed for (change 0295): the RANKED GUESS comment asks to be deleted
  // "once the capability is confirmed", and agents deleted it by hand.
  const next = insertOps(text, lines).replace(/<!-- RANKED GUESS —[\s\S]*?-->\r?\n?\r?\n?/, "");
  const current = read(specPath);
  const dry = applyOps(current, extractOps(next));
  if (dry.errors.length > 0) {
    return { code: EXIT.GATE, error: `the ops block would not apply to ${relPath(projectRoot, specPath)} — nothing written`, details: dry.errors };
  }
  mkdirp(path.dirname(deltaPath));
  write(deltaPath, next, { force: true });
  addAffectedSpec(projectRoot, id, capability);
  // What the delta leaves behind, said now rather than after the archive
  // (change 0280).
  const advice = deltaAdvice(projectRoot, current, dry.text, dry.replaced);
  // What each replace op added here takes out, said every time (change
  // 0311): the number names the target, the old text confirms it.
  const replaced = applyOps(current, lines.map((l) => parseOp(l))).replaced;
  return { code: EXIT.OK, deltaRel: relPath(projectRoot, deltaPath), created, block: extractOps(next).map((o) => o.verb), advice, replaced, numbers: newNumbers(capability, dry.text, lines) };
}

/**
 * The number each requirement and criterion this call appends will have
 * once the delta lands (change 0342, dogfood round 7: an orchestrator
 * guessed "carrinho-R2" for a card, and the new unwanted one was R3).
 * @param {string} capability
 * @param {string} merged the spec as the whole block leaves it
 * @param {string[]} lines the op lines this call added
 * @returns {string[]}
 */
function newNumbers(capability, merged, lines) {
  const out = [];
  const where = earsPositions(merged);
  const text = merged.split(/\r?\n/);
  const criteria = parseAcceptanceCriteria(merged);
  for (const l of lines) {
    const op = /** @type {{ verb: string, section?: string, value?: string }} */ (parseOp(l));
    const value = (op.value ?? "").trim();
    if (op.verb === "append-requirement") {
      const at = [...where.entries()].filter(([ln]) => text[ln - 1].replace(/^-\s+/, "").trim() === value).pop();
      if (at) out.push(`${capability}-R${at[1].r} · ${at[1].section ?? op.section} ${at[1].n}: ${value.slice(0, 60)}${value.length > 60 ? "…" : ""}`);
    } else if (op.verb === "append-criterion") {
      const row = criteria.filter((r) => r.body.trim() === value).pop();
      if (row) out.push(`${capability}-C${row.n} · criterion ${row.n}: ${value.slice(0, 60)}${value.length > 60 ? "…" : ""}`);
    }
  }
  return out;
}

/**
 * The specs as this change's MODIFIED deltas will leave them, computed in
 * memory (change 0310): what the close's coverage step will read once the
 * apply has written them. A delta that is ADDED or REMOVED, or whose ops do
 * not apply, leaves its capability out — the apply step reports that one.
 * @param {string} projectRoot
 * @param {string} changeDir
 * @returns {Map<string, string>} capability → projected spec text
 */
export function projectedSpecs(projectRoot, changeDir) {
  /** @type {Map<string, string>} */
  const out = new Map();
  for (const deltaPath of walk(path.join(changeDir, "specs"))) {
    if (!deltaPath.endsWith("delta.md")) continue;
    const text = read(deltaPath);
    const operation = parseOperation(text);
    const cap = parseCapabilityFromDelta(text, deltaPath);
    if (!cap) continue;
    // An ADDED delta's body, after its `---`, is the spec the apply writes.
    if (operation === "ADDED") {
      const lines = text.split(/\r?\n/);
      const rule = lines.findIndex((l) => l.trim() === "---");
      if (rule >= 0) out.set(cap, lines.slice(rule + 1).join("\n").replace(/^\s+/, ""));
      continue;
    }
    if (operation !== "MODIFIED") continue;
    const specPath = path.join(projectRoot, ".doctrina", "specs", cap, "spec.md");
    if (!isFile(specPath)) continue;
    const ops = extractOps(text);
    if (ops.length === 0) continue;
    const dry = applyOps(out.get(cap) ?? read(specPath), ops);
    if (dry.errors.length === 0) out.set(cap, dry.text);
  }
  return out;
}

/**
 * Name `capability` in the proposal's `Affects specs:` header when the
 * header does not already (change 0207). A change whose delta targets a
 * capability affects that spec, and a header left empty while the delta
 * folder said otherwise was the one fact `prime`, `status` and the review
 * of the proposal disagreed on. A chore's "(none — chore)" is left alone:
 * that is a declaration, and the structure gate is where a chore carrying a
 * delta gets questioned.
 *
 * @param {string} projectRoot
 * @param {string} id
 * @param {string} capability
 * @returns {boolean} whether the header changed
 */
export function addAffectedSpec(projectRoot, id, capability) {
  const proposalPath = path.join(projectRoot, ".doctrina", "changes", id, "proposal.md");
  if (!isFile(proposalPath)) return false;
  const text = read(proposalPath);
  const m = text.match(/^(-[ \t]+\*\*Affects specs:\*\*)([^\r\n]*)/m);
  if (!m) return false;
  const current = m[2].trim();
  if (/^\(none/i.test(current)) return false;
  const named = current.split(",").map((s) => s.trim().replace(/`/g, "")).filter(Boolean);
  if (named.includes(capability)) return false;
  const value = [...named, capability].join(", ");
  write(proposalPath, text.replace(m[0], `${m[1]} ${value}`), { force: true });
  reindexChange(projectRoot, id);
  return true;
}

/**
 * The advisory findings of a delta about to land (change 0280): requirements
 * it writes in a shape the EARS check warns about, and prose lines that
 * still cite a value it replaced.
 * @param {string} projectRoot
 * @param {string} before
 * @param {string} after
 */
export function deltaAdvice(projectRoot, before, after, replaced = /** @type {{ verb: string, label: string, old: string, now: string }[]} */ ([])) {
  let language = null;
  try { language = loadConfig(projectRoot).language; } catch { /* default */ }
  return { ears: newEarsFindings(before, after, { language }), stale: staleProse(before, after), swaps: suspiciousSwaps(replaced), proofs: unprovenClaims(projectRoot, before, after) };
}

/**
 * The [verified] criteria a delta writes whose proof the close's coverage
 * will not find (change 0342, dogfood round 7): a path written without
 * backticks is no citation, and a cited file not on disk yet is a proof
 * still to write. Said when the delta is written, not at the close.
 * @param {string} projectRoot
 * @param {string} before
 * @param {string} after
 * @returns {{ n: number, path: string | null }[]}
 */
export function unprovenClaims(projectRoot, before, after) {
  const had = new Set(parseAcceptanceCriteria(before).map((r) => r.body.trim()));
  const out = [];
  for (const row of parseAcceptanceCriteria(after)) {
    if (had.has(row.body.trim()) || !isVerified(row)) continue;
    if (row.proofPaths.length === 0) { out.push({ n: row.n, path: null }); continue; }
    const missing = row.proofPaths.find((p) => !exists(path.join(projectRoot, p.replace(/(::|#|:\d).*$/, ""))));
    if (missing && row.proofPaths.every((p) => !exists(path.join(projectRoot, p.replace(/(::|#|:\d).*$/, ""))))) out.push({ n: row.n, path: missing });
  }
  return out;
}

/**
 * The advice as the lines a command prints.
 * @param {{ ears: { message: string, text: string, section?: string, n?: number }[], stale: { line: number, section: string, token: string, now?: string }[], swaps?: { verb: string, label: string, old: string, now: string }[], proofs?: { n: number, path: string | null }[] }} advice
 * @param {string} specRel
 */
export function adviceLines(advice, specRel) {
  const out = [];
  const clip = (/** @type {string} */ t) => (t.length > 70 ? t.slice(0, 67) + "…" : t);
  for (const w of advice.swaps ?? []) out.push(`${specRel}: ${w.verb} ${w.label} takes out "${clip(w.old)}" and writes "${clip(w.now)}" — they share almost no words; check that ${w.label} is the line you mean`);
  // Named as the delta writes it (change 0342): the line is the delta's,
  // and the fix is the op that rewrites it, not an edit of the spec.
  for (const f of advice.ears) {
    const at = f.section ? `${f.section} ${f.n}` : "a requirement";
    const fix = f.section ? ` — rewrite it in the delta: \`change delta --replace-requirement "${at}: <text>"\`` : "";
    out.push(`the delta writes ${at} into ${specRel}: ${f.message} — "${f.text.replace(/^-\s+/, "").slice(0, 80)}"${fix} (the validate of the close warns about it)`);
  }
  for (const p of advice.stale) {
    // The fix that fits where the line sits (change 0319): a requirement or
    // criterion has a replace op of its own, a prose section has
    // `--replace-section`; editing the spec line itself stays an option.
    const where = p.section || "prose";
    const fix = /^(ubiquitous|event|state|unwanted|optional|requirements)/i.test(where)
      ? "`change delta --replace-requirement`"
      : /^acceptance/i.test(where)
        ? "`change delta --replace-criterion`"
        : `\`change delta --replace-section "${p.section || "<Heading>"}: <text>"\``;
    out.push(p.now
      ? `${specRel}:${p.line} ${where} still says ${p.token}, and the delta writes ${p.now} — edit that line of the spec itself in this change, or rewrite it in the delta with ${fix}`
      : `${specRel}:${p.line} ${where} still says "${p.token}", which the delta replaced — edit that line of the spec itself in this change, or rewrite it in the delta with ${fix}`);
  }
  for (const p of advice.proofs ?? []) {
    out.push(p.path === null
      ? `${specRel}: criterion ${p.n} is [verified] and cites no path in backticks — coverage counts only a path written in backticks, and the close refuses without one; rewrite it with \`change delta --replace-criterion "${p.n}: <text> — verified by <path in backticks>"\``
      : `${specRel}: criterion ${p.n} cites \`${p.path}\`, which is not on disk yet — write it before the close, whose coverage reads it`);
  }
  // Said once, after them: advice, never a gate (round-5 dogfood — an agent
  // could not tell whether the close would stop on it).
  if (out.length > 0) out.push("advice only — the close does not stop on these; leave a line that is still true");
  return out;
}

/**
 * A NEW capability, written inside its change (change 0378). In the dogfood
 * comparison eight runs met a contradiction: `spec new` with content wrote
 * the spec outside the change, after which the playbook's "ADDED delta with
 * the full body" no longer applied. The same op lines now build the ADDED
 * body from the spec template, in the change's delta; the close writes the
 * spec. A later call edits that body.
 * @param {string} projectRoot
 * @param {string} id
 * @param {string} capability
 * @param {string[]} lines
 */
function addToNewCapability(projectRoot, id, capability, lines) {
  if (!/^[a-z][a-z0-9-]*$/.test(capability)) {
    return { code: EXIT.USAGE, error: `"${capability}" is not a capability name (lowercase letters, digits and hyphens)` };
  }
  const deltaPath = path.join(projectRoot, ".doctrina", "changes", id, "specs", capability, "delta.md");
  const created = !isFile(deltaPath);
  let body;
  if (!created && parseOperation(read(deltaPath)) === "ADDED") {
    const text = read(deltaPath);
    const sep = text.indexOf("\n---\n");
    body = sep < 0 ? "" : text.slice(sep + 5).replace(/^\n+/, "");
  }
  // The scaffold's "delta body below" marker is not a body.
  if (!body || !body.replace(/<!--[\s\S]*?-->/g, "").trim()) {
    body = substitute(readTemplate(projectRoot, "spec.md.template").body, { CAPABILITY: capability, DATE: today() });
  }
  // A new spec starts at its first version: a bump is meaningless here.
  const ops = lines.map((l) => parseOp(l)).filter((/** @type {any} */ op) => op.verb !== "bump-version");
  if (ops.length === 0) {
    return { code: EXIT.USAGE, error: `capability "${capability}" has no spec, and a version bump alone does not write one`,
      hint: `a new capability starts at 0.1.0 — give it content: \`doctrina change delta ${id} ${capability} --op "replace-section Purpose: …" --requirement "…" --criterion "…"\`` };
  }
  // The template's placeholder criterion is replaced by the first one.
  const firstPlaceholder = (parseAcceptanceCriteria(body)[0]?.body ?? "").includes("<observable signal>");
  const fixed = ops.map((/** @type {any} */ op, i) => firstPlaceholder && op.verb === "append-criterion" && ops.findIndex((/** @type {any} */ o) => o.verb === "append-criterion") === i
    ? parseOp(`replace-criterion 1: ${op.value}`) : op);
  const result = applyOps(body, fixed);
  if (result.errors.length > 0) {
    return { code: EXIT.GATE, error: `the ops would not build the new spec "${capability}" — nothing written`, details: result.errors };
  }
  let next = result.text;
  if (ops.some((/** @type {any} */ op) => op.verb === "append-requirement")) {
    const out = [];
    let inReq = false;
    for (const line of next.split("\n")) {
      if (/^##\s/.test(line)) inReq = /^##\s+Requirements\b/i.test(line);
      if (inReq && /^-\s*$/.test(line)) continue;
      out.push(line);
    }
    next = out.join("\n").replace(/\n{3,}/g, "\n\n");
  }
  const delta = `# Spec Delta — capability: ${capability}\n\n**Operation:** ADDED\n**Target spec on apply:** \`.doctrina/specs/${capability}/spec.md\`\n\n` +
    `<!-- A NEW capability, built by \`doctrina change delta\` (change 0378): the body below is the whole spec the close writes. Add to it with \`doctrina change delta ${id} ${capability} --requirement … --criterion …\`. -->\n\n---\n\n${next}`;
  mkdirp(path.dirname(deltaPath));
  write(deltaPath, delta, { force: true });
  addAffectedSpec(projectRoot, id, capability);
  return { code: EXIT.OK, deltaRel: relPath(projectRoot, deltaPath), created, block: ["ADDED", ...fixed.map((/** @type {any} */ o) => o.verb)], newCapability: true, numbers: newNumbers(capability, next, lines), leftovers: templateLeftovers(next) };
}

/**
 * Write a change's What, Scope boundaries, Affects specs header and tasks
 * (`change fill`, and `work --what/--task` as the change opens — change
 * 0406). Each file keeps its own line ending. A task may carry its card's
 * lines after a bar (change 0337): "write the endpoint | Files: src/x.js |
 * Verify: npm test"; a bar not followed by a "Name:" stays in the text.
 * @param {string} projectRoot
 * @param {string} id
 * @param {{ what?: string[], scope?: string[], tasks?: string[], affects?: string }} values
 * @returns {{ code: number, done: string[], error?: string }}
 */
export function fillChange(projectRoot, id, { what = [], scope = [], tasks = [], affects = undefined }) {
  const bullet = (/** @type {string} */ v) => (/^\s*[-*]\s/.test(v) ? v : `- ${v}`);
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  /** @type {string[]} */
  const done = [];
  if (!isFile(path.join(changeDir, "proposal.md"))) {
    return { code: EXIT.USAGE, done, error: `no open change "${id}" (.doctrina/changes/${id}/proposal.md)` };
  }
  const proposalPath = path.join(changeDir, "proposal.md");
  // The proposal's Affects specs header, set whole (change 0382).
  if (affects !== undefined) {
    const caps = affects.split(/[,\s]+/).map((v) => v.replace(/`/g, "").trim()).filter(Boolean);
    const bad = caps.filter((v) => !/^[a-z0-9][a-z0-9-]*$/.test(v));
    if (bad.length > 0) return { code: EXIT.USAGE, done, error: `--affects takes capability names: ${bad.join(", ")} ${bad.length === 1 ? "is" : "are"} not one — nothing written` };
    const text = read(proposalPath);
    const re = /^(-[ \t]+\*\*Affects specs:\*\*)[^\r\n]*/m;
    if (!re.test(text)) return { code: EXIT.GATE, done, error: "proposal.md has no `- **Affects specs:**` header — nothing written" };
    write(proposalPath, text.replace(re, `$1 ${caps.length ? caps.join(", ") : "(none)"}`), { force: true });
    done.push(`Affects specs (${caps.length ? caps.join(", ") : "none"})`);
  }
  if (what.length + scope.length > 0) {
    const original = read(proposalPath);
    let text = original;
    for (const [heading, values] of /** @type {[string, string[]][]} */ ([["What", what.map(bullet)], ["Scope boundaries", scope.map(bullet)]])) {
      if (values.length === 0) continue;
      const filled = fillSection(text, heading, values);
      if (filled === null) return { code: EXIT.GATE, done, error: `proposal.md has no "## ${heading}" section — nothing written` };
      text = filled;
      done.push(`${heading} (${values.length} line${values.length === 1 ? "" : "s"})`);
    }
    write(proposalPath, withEol(text, eolOf(original)), { force: true });
  }
  if (tasks.length > 0) {
    const tasksPath = path.join(changeDir, "tasks.md");
    const tasksText = isFile(tasksPath) ? read(tasksPath) : `# Tasks — Change ${id}\n`;
    const lines = tasksText.split(/\r?\n/);
    const taskLines = (/** @type {string} */ t) => {
      const parts = t.split(/\s*\|\s*(?=[A-Za-z][A-Za-z ]{0,20}:)/);
      return [`- [ ] ${parts[0].trim()}`, ...parts.slice(1).map((d) => `  ${d.trim()}`)];
    };
    const queue = [...tasks];
    for (let i = 0; i < lines.length && queue.length > 0; i++) {
      if (/^\s*-\s+\[ \]\s*$/.test(lines[i])) {
        const block = taskLines(/** @type {string} */ (queue.shift()));
        lines.splice(i, 1, ...block);
        i += block.length - 1;
      }
    }
    if (queue.length > 0) {
      let last = -1;
      lines.forEach((l, i) => { if (/^\s*-\s+\[[ xX]\]/.test(l)) last = i; });
      let at = last >= 0 ? last + 1 : lines.length;
      while (last >= 0 && at < lines.length && /^\s+\S/.test(lines[at])) at++;
      lines.splice(at, 0, ...queue.flatMap(taskLines));
    }
    // A scaffold box left empty is a placeholder the tasks given did not
    // need: `change tick` refuses it and the archive counts it (change 0318).
    for (let i = lines.length - 1; i >= 0; i--) if (/^\s*-\s+\[ \]\s*$/.test(lines[i])) lines.splice(i, 1);
    write(tasksPath, withEol(lines.join("\n").replace(/\n*$/, "\n"), eolOf(tasksText)), { force: true });
    done.push(`${tasks.length} task${tasks.length === 1 ? "" : "s"}`);
  }
  return { code: EXIT.OK, done };
}

/**
 * Replace a section's unwritten body (its placeholder comment, or nothing)
 * with `values`, or append them to a body already written. Null when the
 * section is absent.
 * @param {string} text
 * @param {string} heading
 * @param {string[]} values
 */
function fillSection(text, heading, values) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i").test(l));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  if (end < 0) end = lines.length;
  const body = lines.slice(start + 1, end);
  const written = body.join("\n").replace(/<!--[\s\S]*?-->/g, "").trim() !== "";
  const next = written
    ? [...body.slice(0, body.length - (body.length - body.findLastIndex((l) => l.trim() !== "")) + 1), ...values, ""]
    : ["", ...values, ""];
  lines.splice(start + 1, end - start - 1, ...next);
  return lines.join("\n");
}
