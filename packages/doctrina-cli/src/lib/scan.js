// @ts-check
import { getHeader, getSection, parseChangeTitle } from "./doc-model.js";
import { projectName } from "./project.js";
import path from "node:path";
import { readdirSync } from "node:fs";
import { isDir, isFile, read, walk } from "./fs-ops.js";
import { today } from "./dates.js";
import { cliVersion, newestVersion } from "./version.js";
import { load } from "./index-json.js";
import { parseFrontmatter, isScaffoldValue } from "./doc-model.js";
import { parseCapabilityFromDelta } from "./doc-model.js";
import { extractOps } from "./spec-ops.js";
import { parseOperation } from "./doc-model.js";
import { git, gitLines, isRepo, GIT_STATE } from "./git.js";

// Header reading lives in ONE place now (lib/doc-model.js, audit item M3).
// These two names survive because dozens of call sites use them and the
// distinction they once encoded — spec style vs list style — is now the
// document model's job, not the caller's.
export function specHeader(text, name) {
  return getHeader(text, name);
}

export function listHeader(text, name) {
  return getHeader(text, name);
}

/** @returns {string[]} */
export function parseDependsOn(text) {
  const raw = specHeader(text, "Depends on");
  if (!raw || /^n\/a\b/i.test(raw.trim()) || raw.trim() === "—") return [];
  return raw.match(/[a-z][a-z0-9][a-z0-9-]*/g) ?? [];
}

/**
 * The source globs a spec DECLARES as its own, from the optional
 * `**Source:**` header — comma-separated, `*` inside a segment and `**`
 * across directories (the same minimal glob the contract's Selectors use).
 *
 * Doctrina infers nothing about which code belongs to which capability
 * (ADR 0027, and the same principle ADR 0023 applies to the runtime
 * surface). Before this header the only signals were the capability name
 * appearing as a path segment and the spec happening to cite a filename,
 * which left 80 of this repository's 92 source files owned by nobody — so
 * `review`, the gate that asks whether the spec kept up with the code,
 * could not see the code it was reviewing.
 *
 * Returns [] when the header is absent, "n/a", or "—".
 */
export function parseSourceGlobs(text) {
  const raw = specHeader(text, "Source");
  if (!raw || /^n\/a\b/i.test(raw.trim()) || raw.trim() === "—") return [];
  // Split on commas at brace depth ZERO: a comma inside `{a,b}` separates
  // alternatives of ONE glob, not two globs, and splitting on it blindly
  // shreds every grouped declaration into fragments that match nothing.
  const out = [];
  let cur = "";
  let depth = 0;
  for (const ch of raw) {
    if (ch === "{") depth += 1;
    else if (ch === "}") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out.map((g) => g.trim().replace(/^`|`$/g, "").trim()).filter(Boolean);
}

function dirEntries(dir) {
  if (!isDir(dir)) return [];
  return readdirSync(dir).filter((e) => !e.startsWith(".")).sort();
}


// The capabilities an ADR governs, from its optional "Scope:" header
// (M4). Returns [] when absent, "n/a", or "—" — an unscoped ADR is global
// and belongs in every pack, which is what keeps this backward compatible.
/** @returns {string[]} */
export function parseAdrScope(text) {
  const raw = listHeader(text, "Scope");
  if (!raw || /^n\/a\b/i.test(raw.trim()) || raw.trim() === "—") return [];
  return raw.match(/[a-z][a-z0-9][a-z0-9-]*/g) ?? [];
}

// One sentence describing what an ADR decided, taken from its "## Decision"
// section. This is what a budget-constrained pack falls back to before it
// drops an ADR entirely: a title and a sentence still carry the decision,
// where an omission carries nothing.
export function adrSummary(text) {
  const body = getSection(text, "Decision");
  if (!body) return null;
  for (const line of body.split("\n")) {
    const s = line.trim();
    if (!s || s.startsWith("<!--") || s.startsWith("#") || s.startsWith("|")) continue;
    // Take the first sentence, capped so the index stays scannable.
    const plain = s.replace(/^[-*\d.]+\s*/, "").replace(/\*\*/g, "");
    const sentence = (plain.match(/^.*?[.!?](?=\s|$)/) ?? [plain])[0].trim();
    if (sentence.length < 12) continue;
    return sentence.length > 220 ? sentence.slice(0, 217).trimEnd() + "..." : sentence;
  }
  return null;
}

// The index entry for ONE decision, derived from its file. This is the
// single definition of a decision record: `deriveIndex` builds the whole
// list from it, and `doctrina decision new` registers a new ADR through it
// rather than assembling a look-alike by hand. Two constructors for one
// record shape is how a field added to the deriver (M4's `summary`) turns
// every freshly created ADR into index drift the moment it is written.
export function decisionEntry(text, basename, prev, date) {
  const id = basename.match(/^(\d{4})-/)?.[1] ?? prev?.id ?? "0000";
  const titleMatch = text.match(/^#\s+ADR\s+\d{4}\s*[—-]\s*(.+)$/m);
  const entry = {
    id,
    path: `.doctrina/decisions/${basename}`,
    title: titleMatch ? titleMatch[1].trim() : prev?.title ?? basename,
    status: listHeader(text, "Status") ?? prev?.status ?? "proposed",
    date: listHeader(text, "Date") ?? prev?.date ?? date,
  };
  const supersedes = listHeader(text, "Supersedes");
  if (supersedes && supersedes !== "—") entry.supersedes = supersedes;
  const supersededBy = listHeader(text, "Superseded by");
  if (supersededBy && supersededBy !== "—") entry.superseded_by = supersededBy;
  const landed = listHeader(text, "Landed");
  if (landed && landed !== "—") entry.landed = landed;
  // Scope (M4): the capabilities this decision governs. ADRs are immutable
  // and never retire, so without a scope every accepted ADR loads into every
  // context pack forever — the pack grows O(project age) with no decay. An
  // ADR with no Scope: is GLOBAL by definition, the backward-compatible
  // default.
  const scope = parseAdrScope(text);
  if (scope.length > 0) entry.scope = scope;
  // Summary: one sentence from the Decision section, so a pack over budget
  // can degrade an ADR to title + summary instead of dropping it outright.
  const summary = adrSummary(text);
  if (summary) entry.summary = summary;
  return entry;
}

/**
 * The index entry for ONE open change, derived from its proposal. Same
 * discipline as `decisionEntry` above and for the same reason: `deriveIndex`
 * builds the whole list from it, and `doctrina work` / `change new` register
 * a new change THROUGH it instead of assembling a look-alike by hand.
 *
 * Two constructors for one record shape is how the `lane` field (change 0042)
 * — added to the deriver and not to the writer — turned every freshly opened
 * change into index drift the moment it was written: `doctrina work` followed
 * by `doctrina validate` errored on a tree nobody had touched.
 *
 * @param {string} proposal Text of the change's proposal.md ("" when absent).
 * @param {string} id       The change id (its directory name).
 * @param {object|null} prev The entry already in the index, when there is one.
 * @param {string} date     Fallback for a proposal carrying no Date header.
 */
export function changeEntry(proposal, id, prev, date) {
  const title = parseChangeTitle(proposal);
  return {
    id,
    title: title ?? prev?.title ?? id,
    path: `.doctrina/changes/${id}`,
    status: listHeader(proposal, "Status") ?? prev?.status ?? "proposed",
    opened: listHeader(proposal, "Date") ?? prev?.opened ?? date,
    // The lane the change was born in (change 0042). Optional: a change
    // opened before the field existed simply has none, and every consumer
    // treats its absence as "unknown" rather than as a lane.
    ...laneOf(proposal, prev),
  };
}


// An archived change, as an index entry — the one constructor both the
// rebuild and `change archive` use. They each built their own, and neither
// carried the lane: an archived change lost the lane it was born in, so the
// report's "Lanes" section counted the whole history as unknown (change
// 0192), which is the question change 0042 recorded the lane to answer.
export function archivedChangeEntry(proposal, { id, archiveName, applied, specsAffected, prev = /** @type {any} */ (null), title = /** @type {string | null | undefined} */ (undefined) }) {
  return {
    id,
    title: (title === undefined ? parseChangeTitle(proposal) : title) ?? prev?.title ?? id,
    path: `.doctrina/changes/archive/${archiveName}`,
    status: "applied",
    applied,
    specs_affected: specsAffected,
    ...laneOf(proposal, prev),
  };
}

// Regenerate the index object from the artifacts on disk. The files are
// the source of truth; fields with no on-disk source (project name,
// framework_version, product metadata) are carried over from `current`.
export function deriveIndex(projectRoot, current) {
  const dot = path.join(projectRoot, ".doctrina");
  const date = today();
  const cur = current?.artifacts ?? {};

  const out = {
    $schema_version: current?.$schema_version ?? "0.1.0",
    project: projectName(projectRoot, current),
    framework_version: current?.framework_version ?? "0.0.0",
    last_updated: current?.last_updated ?? date,
    // Project settings, carried over verbatim. `deriveIndex` rebuilds the
    // artifact graph FROM DISK, so anything it does not explicitly carry is
    // silently erased on the next `index rebuild` — config has no on-disk
    // source to be rederived from, which is exactly why it must be listed
    // here alongside project and framework_version. Absent means defaults.
    ...(current?.config !== undefined ? { config: current.config } : {}),
    artifacts: {
      product: cur.product ?? {
        path: ".doctrina/product.md",
        status: "active",
        version: "0.1.0",
        last_updated: date,
      },
      specs: /** @type {any[]} */ ([]),
      decisions: /** @type {any[]} */ ([]),
      changes: /** @type {any[]} */ ([]),
      changes_archive: /** @type {any[]} */ ([]),
      skills: /** @type {any[]} */ ([]),
      contracts: /** @type {any[]} */ ([]),
    },
  };

  // Specs — headers inside each spec.md win over the previous index.
  const specsDir = path.join(dot, "specs");
  for (const cap of dirEntries(specsDir)) {
    const p = path.join(specsDir, cap, "spec.md");
    if (!isFile(p)) continue;
    const text = read(p);
    const prev = (cur.specs ?? []).find((s) => s.id === cap);
    const entry = {
      id: cap,
      path: `.doctrina/specs/${cap}/spec.md`,
      status: specHeader(text, "Status") ?? prev?.status ?? "active",
      version: specHeader(text, "Version") ?? prev?.version ?? "0.1.0",
      last_updated: specHeader(text, "Last updated") ?? prev?.last_updated ?? date,
    };
    // Implementation is the capability axis (planned -> partial ->
    // implemented -> verified), independent of the document Status. Only
    // record it when the spec declares it or the index already tracked it,
    // so specs that never opted in (e.g. bug specs) stay off the axis.
    // The stored value keeps any explanatory note after the state word.
    const implRaw = specHeader(text, "Implementation");
    const impl = implRaw ? implRaw.trim() : prev?.implementation;
    if (impl) entry.implementation = impl;
    // Realizes: the product intent anchors this capability delivers (ADR
    // 0006). Stored as an id list so the provenance link is queryable, not
    // just prose. Header wins over the previous index, like Implementation.
    const realizesRaw = specHeader(text, "Realizes");
    const realizes = realizesRaw ? (realizesRaw.match(/[A-Z]+\d+/g) ?? []) : prev?.realizes;
    if (realizes && realizes.length) entry.realizes = realizes;
    // Depends on: sibling capabilities this spec builds on (0.11.0 field
    // review — specs cited each other only in prose, unreadable by machine).
    // Stored as a capability-id list so `why` can show the graph, `context`
    // can pull dependencies into the read pack, and `review` can flag
    // dependents of a touched capability.
    const depends = specHeader(text, "Depends on") !== null ? parseDependsOn(text) : prev?.depends_on;
    if (depends && depends.length) entry.depends_on = depends;
    // Source: the code this capability owns (change 0077). Declared, never
    // inferred — the same discipline ADR 0023 applies to the runtime surface.
    const source = specHeader(text, "Source") !== null ? parseSourceGlobs(text) : prev?.source;
    if (source && source.length) entry.source = source;
    out.artifacts.specs.push(entry);
  }

  // Decisions — NNNN-slug.md files; Status/Date headers win.
  const adrDir = path.join(dot, "decisions");
  for (const f of walk(adrDir)) {
    const base = path.basename(f);
    const m = base.match(/^(\d{4})-.*\.md$/);
    if (!m) continue;
    const prev = (cur.decisions ?? []).find((d) => d.id === m[1]);
    out.artifacts.decisions.push(decisionEntry(read(f), base, prev, date));
  }

  // Open changes — every directory except archive/.
  const changesDir = path.join(dot, "changes");
  for (const id of dirEntries(changesDir)) {
    if (id === "archive") continue;
    if (!isDir(path.join(changesDir, id))) continue;
    const prev = (cur.changes ?? []).find((c) => c.id === id);
    const proposalPath = path.join(changesDir, id, "proposal.md");
    const proposal = isFile(proposalPath) ? read(proposalPath) : "";
    out.artifacts.changes.push(changeEntry(proposal, id, prev, date));
  }

  // Archived changes — folder name carries the applied date and id.
  const archiveDir = path.join(changesDir, "archive");
  for (const name of dirEntries(archiveDir)) {
    const m = name.match(/^(\d{4}-\d{2}-\d{2})-(.+)$/);
    if (!m || !isDir(path.join(archiveDir, name))) continue;
    const prev = (cur.changes_archive ?? []).find((c) => c.path?.endsWith(name));
    const proposalPath = path.join(archiveDir, name, "proposal.md");
    const proposal = isFile(proposalPath) ? read(proposalPath) : "";
    const title = parseChangeTitle(proposal);
    const specsAffected = [];
    for (const deltaPath of walk(path.join(archiveDir, name, "specs"))) {
      if (!deltaPath.endsWith("delta.md")) continue;
      const text = read(deltaPath);
      const capability = parseCapabilityFromDelta(text, deltaPath);
      if (capability) {
        specsAffected.push({ capability, operation: parseOperation(text) ?? "MODIFIED" });
      }
    }
    out.artifacts.changes_archive.push(archivedChangeEntry(proposal, {
      id: m[2], archiveName: name, applied: m[1], specsAffected, prev, title,
    }));
  }

  // Contracts — the integration/runtime surface (ports, env, interfaces)
  // that no single capability owns. Headers inside each contract win.
  const contractsDir = path.join(dot, "contracts");
  for (const f of walk(contractsDir)) {
    if (!f.endsWith(".md")) continue;
    const id = path.basename(f, ".md");
    const text = read(f);
    const prev = (cur.contracts ?? []).find((s) => s.id === id);
    out.artifacts.contracts.push({
      id,
      path: `.doctrina/contracts/${id}.md`,
      status: specHeader(text, "Status") ?? prev?.status ?? "active",
      last_updated: specHeader(text, "Last updated") ?? prev?.last_updated ?? date,
    });
  }

  // Skills — a WRITTEN frontmatter description wins. The rebuild is the one
  // reconciliation (change 0177 retired `skill sync`, which did a subset of
  // this), so it carries sync's rule: a description still in the scaffold's
  // `<...>` form never overwrites one somebody wrote (change 0111), and the
  // entry's date moves when its description does.
  const skillsDir = path.join(dot, "skills");
  for (const f of walk(skillsDir)) {
    if (!f.endsWith(".md")) continue;
    const id = path.basename(f, ".md");
    const prev = (cur.skills ?? []).find((s) => s.id === id);
    const written = parseFrontmatter(read(f), "description");
    const kept = prev?.description && !isScaffoldValue(prev.description) ? prev.description : null;
    const description = written && !isScaffoldValue(written)
      ? written
      : kept ?? written ?? "<edit me — one-sentence summary>";
    out.artifacts.skills.push({
      id,
      path: `.doctrina/skills/${id}.md`,
      description,
      last_updated: prev && prev.description === description ? prev.last_updated ?? date : date,
    });
  }

  // Entrypoint — the root AGENTS.md the agent reads first (the hub the
  // AGENTS.md-drift gate in `validate` keeps honest). Registering it closes
  // the machine-readable graph in both directions: a tool that enumerates
  // index.json finds the hub itself, not only the artifacts the hub points at.
  // Path-only, so the field never churns the index.
  out.artifacts.entrypoint = { path: "AGENTS.md" };

  return out;
}

// Deterministic stringify (sorted keys) so two indexes compare by content,
// not by key insertion order.
export function stableStringify(value) {
  if (Array.isArray(value)) {
    return "[" + value.map(stableStringify).join(",") + "]";
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value).sort();
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(value[k])).join(",") + "}";
  }
  return JSON.stringify(value);
}

// Content equality ignoring the root last_updated timestamp. Absent
// artifact categories compare equal to empty ones so pre-skills indexes
// are not flagged for a purely structural difference.
export function indexesMatch(a, b) {
  if (!a || !b) return false;
  const normalize = (x) => {
    const clone = { ...x };
    delete clone.last_updated;
    const arts = { ...(clone.artifacts ?? {}) };
    for (const cat of ["specs", "decisions", "changes", "changes_archive", "skills", "contracts"]) {
      arts[cat] = arts[cat] ?? [];
    }
    clone.artifacts = arts;
    return clone;
  };
  return stableStringify(normalize(a)) === stableStringify(normalize(b));
}

// The lane recorded in a proposal header (change 0042), as an index field —
// or nothing at all. A change opened before the field existed, or one whose
// header is still the empty scaffold, has no lane, and "unknown" is the
// honest answer rather than a default that would poison the mix.
function laneOf(proposal, prev) {
  const raw = (listHeader(proposal, "Lane") ?? "").trim();
  if (!raw) return prev?.lane ? { lane: prev.lane } : {};
  return { lane: raw };
}

/**
 * Is the on-disk index still what the tree derives to, and if not, how does
 * it differ?
 *
 * `index rebuild` renders this (and writes the derived index when asked);
 * `doctor` reports it as one row. Before this it was the command's private
 * business, so `doctor` answered "has the index drifted?" by spawning the
 * CLI again and reading an exit code (audit finding F4).
 *
 * The framework stamp is migrated to the running CLI here rather than in the
 * caller: deriveIndex carries the old value over so `next` does not nag on a
 * version-only difference, and overriding it lets a stale stamp COUNT as
 * drift, so `index rebuild` both reports and fixes it instead of
 * short-circuiting on "nothing to do".
 *
 * @param {string} projectRoot
 * @returns {{ok: boolean, drift: string[], derived: any, current: any, unreadable: string|null}}
 */
export function collectIndexDrift(projectRoot) {
  let current = null;
  let unreadable = null;
  try {
    current = load(projectRoot);
  } catch (err) {
    unreadable = err.message;
  }
  const derived = deriveIndex(projectRoot, current);
  // A stamp ahead of this CLI is not drift (change 0116): the tree is
  // managed by a newer release, and `--check` in CI must not go red because
  // one teammate's CLI is older than the one that last wrote the index.
  derived.framework_version = newestVersion(current?.framework_version, cliVersion());
  if (indexesMatch(derived, current)) {
    return { ok: true, drift: [], derived, current, unreadable };
  }
  return { ok: false, drift: describeDrift(current, derived), derived, current, unreadable };
}

// Human-readable category-level drift between the on-disk index and the
// derived one: added / removed / changed entry ids.
function describeDrift(current, derived) {
  const lines = [];
  if (!current) return ["index.json missing or unreadable"];
  if ((current.framework_version ?? null) !== (derived.framework_version ?? null)) {
    lines.push(`framework_version: ${current.framework_version ?? "unset"} -> ${derived.framework_version}`);
  }
  const categories = ["specs", "decisions", "changes", "changes_archive", "skills"];
  for (const cat of categories) {
    const cur = new Map((current.artifacts?.[cat] ?? []).map((e) => [e.id, e]));
    const der = new Map((derived.artifacts?.[cat] ?? []).map((e) => [e.id, e]));
    for (const id of der.keys()) {
      if (!cur.has(id)) lines.push(`${cat}: "${id}" on disk but not in index`);
      else if (stableStringify(cur.get(id)) !== stableStringify(der.get(id))) {
        lines.push(`${cat}: "${id}" metadata differs from the files`);
      }
    }
    for (const id of cur.keys()) {
      if (!der.has(id)) lines.push(`${cat}: "${id}" in index but not on disk`);
    }
  }
  if (stableStringify(current.artifacts?.product ?? null) !== stableStringify(derived.artifacts.product)) {
    lines.push("product: metadata differs");
  }
  if (lines.length === 0) lines.push("structural difference (key order or missing category)");
  return lines;
}

/**
 * The capabilities that actually have a spec on disk.
 *
 * The one list every command checks a named capability against. `coverage
 * --only` refuses a name that is not in it (change 0090); `context <cap>`
 * refuses the same way, because a scope filter that matches nothing is the
 * same defect wherever it appears. Kept here rather than in either command
 * so the two cannot disagree about which capabilities exist.
 *
 * @param {string} projectRoot
 * @returns {string[]} directory names, in readdir order
 */
export function knownCapabilities(projectRoot) {
  const specsDir = path.join(projectRoot, ".doctrina", "specs");
  if (!isDir(specsDir)) return [];
  return readdirSync(specsDir).filter((e) => isFile(path.join(specsDir, e, "spec.md")));
}

/**
 * Which capabilities declare a dependency on any of `caps`.
 *
 * The `**Depends on:**` header is the tree's only machine-readable statement
 * that one capability builds on another, and two commands ask the same
 * question of it: `review` notes a dependent whose ground moved, and `close`
 * reports their coverage alongside the change's own. One definition, so they
 * cannot disagree about who depends on what.
 *
 * @param {string} projectRoot
 * @param {Iterable<string>} caps
 * @returns {{capability: string, dependsOn: string[]}[]} sorted by capability
 */
export function dependentsOf(projectRoot, caps) {
  const wanted = new Set(caps);
  const specsDir = path.join(projectRoot, ".doctrina", "specs");
  if (wanted.size === 0 || !isDir(specsDir)) return [];
  const out = [];
  for (const cap of readdirSync(specsDir).sort()) {
    if (wanted.has(cap)) continue;
    const specPath = path.join(specsDir, cap, "spec.md");
    if (!isFile(specPath)) continue;
    const deps = parseDependsOn(read(specPath)).filter((d) => wanted.has(d));
    if (deps.length > 0) out.push({ capability: cap, dependsOn: deps });
  }
  return out;
}

// ---------------------------------------------------------------- staged

/**
 * The same question as `collectIndexDrift`, asked of the COMMIT instead of
 * the disk.
 *
 * `index.json` is derived from the whole tree, so it cannot describe a
 * subset of it. Stage some of `.doctrina/` and the index that rides along
 * names artifacts the commit does not carry — and every gate that would
 * catch it reads the working tree, where those artifacts are still present.
 * Four commits of this repository shipped that way, each green locally and
 * each red on checkout: `index.json references missing artifact`.
 *
 * Read with git plumbing, never from disk: `:<path>` is the staged blob and
 * `ls-files --cached` is the file list the commit will have.
 *
 * @param {string} projectRoot
 * @returns {{ok: boolean, applicable: boolean, missing: string[], unindexed: string[], reason: string|null}}
 */
export function collectStagedIndexDrift(projectRoot) {
  const nothing = { ok: true, applicable: false, missing: [], unindexed: [], reason: null };
  if (!isRepo(projectRoot)) return { ...nothing, reason: "not a git repository" };

  // `:./` reads the path from the current directory. A bare `:.doctrina/…`
  // is read from the top of the repository, so for a project in a subfolder
  // the check answered "no staged index" for every commit (change 0250).
  const blob = git(projectRoot, ["show", ":./.doctrina/index.json"]);
  if (blob.state !== GIT_STATE.OK || !blob.stdout.trim()) {
    // Not staged at all — this commit does not carry an index, so it cannot
    // carry one that disagrees with itself.
    return { ...nothing, reason: "no staged .doctrina/index.json" };
  }

  let staged;
  try {
    staged = JSON.parse(blob.stdout);
  } catch {
    return { ok: false, applicable: true, missing: [], unindexed: [],
      reason: "the staged .doctrina/index.json is not valid JSON" };
  }

  const files = new Set(gitLines(projectRoot, ["ls-files", "--cached", "--", ".doctrina"]));
  // An entry's path is a file for specs, ADRs, skills and contracts, and a
  // DIRECTORY for changes — a directory is in the commit when any file under
  // it is.
  const inCommit = (p) => files.has(p) || [...files].some((f) => f.startsWith(`${p}/`));

  const artifacts = staged.artifacts ?? {};
  const missing = [];
  for (const [kind, entries] of Object.entries(artifacts)) {
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      const p = String(entry?.path ?? "");
      if (p && !inCommit(p)) missing.push(`${kind}: ${p}`);
    }
  }

  // The mirror case: an artifact staged into the commit that the staged index
  // never heard of. Same shapes `index rebuild` derives entries from.
  const indexed = new Set();
  for (const entries of Object.values(artifacts)) {
    if (Array.isArray(entries)) for (const e of entries) indexed.add(String(e?.path ?? ""));
  }
  const unindexed = [];
  for (const f of [...files].sort()) {
    const owner = artifactPathOf(f);
    if (owner && !indexed.has(owner)) unindexed.push(owner);
  }

  const unique = [...new Set(unindexed)];
  return {
    ok: missing.length === 0 && unique.length === 0,
    applicable: true,
    missing,
    unindexed: unique,
    reason: null,
  };
}

// The index entry a staged file belongs to, or null when the file is not an
// artifact (templates, config.json, product.md, the index itself).
function artifactPathOf(file) {
  let m = /^\.doctrina\/specs\/[^/]+\/spec\.md$/.exec(file);
  if (m) return file;
  m = /^\.doctrina\/(?:decisions|skills|contracts)\/[^/]+\.md$/.exec(file);
  if (m) return file;
  m = /^(\.doctrina\/changes\/archive\/[^/]+)\/proposal\.md$/.exec(file);
  if (m) return m[1];
  m = /^(\.doctrina\/changes\/(?!archive\/)[^/]+)\/proposal\.md$/.exec(file);
  if (m) return m[1];
  return null;
}

/**
 * Each delta of a change with its capability and its parsed ops (an empty
 * list for a delta with no ops block) — what `close` reads to know which
 * criteria the change writes (change 0299).
 * @param {string} changeDir
 * @returns {{ cap: string, ops: any[] }[]}
 */
export function changeDeltaOps(changeDir) {
  const out = [];
  for (const deltaPath of walk(path.join(changeDir, "specs"))) {
    if (!deltaPath.endsWith("delta.md")) continue;
    const text = read(deltaPath);
    const cap = parseCapabilityFromDelta(text, deltaPath);
    if (cap) out.push({ cap, ops: extractOps(text).filter((op) => op.verb) });
  }
  return out;
}

// The capabilities a change's deltas target, sorted — the change's own scope.
// `close` gates coverage on it and `review --change` reads it as "these specs
// are being updated by this change", because the delta merges at apply.
export function deltaCapabilities(changeDir) {
  const caps = new Set();
  for (const deltaPath of walk(path.join(changeDir, "specs"))) {
    if (!deltaPath.endsWith("delta.md")) continue;
    const cap = parseCapabilityFromDelta(read(deltaPath), deltaPath);
    if (cap) caps.add(cap);
  }
  return [...caps].sort();
}
