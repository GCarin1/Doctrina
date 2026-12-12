// @ts-check
import { readdirSync } from "node:fs";
import path from "node:path";
import { eolOf, isDir, isFile, read, withEol, write } from "./fs-ops.js";
import { listHeader } from "./scan.js";
import { checklistProgress, maskComments, parseChecklist, setHeader } from "./doc-model.js";
import { parseLedger } from "./ledger.js";
import { terms } from "./lexicon.js";
import { slugify, padNumber } from "./dates.js";
import { artifactRootOf, projectState } from "./workspace.js";
import { sectionOp } from "./spec-ops.js";

// A DELIVERY is one item of work that crosses repositories (ADR 0030): a
// story, a screen, a fix. It lives in the workspace's `deliveries/` and
// holds what no single repository owns — the story, the sources, the plan
// across projects, the release. Each project it touches gets ONE change,
// opened in that repository and carrying `- **Delivery:** <id>`, so the
// delivery's state is READ from the projects, never copied into it.

export const DELIVERY_FILE = "delivery.md";
export const DELIVERY_ID = /^\d{4}-[a-z0-9][a-z0-9-]*$/;

export function deliveriesDir(wsDir) {
  return path.join(wsDir, "deliveries");
}

/** Every delivery on disk, oldest first. */
export function listDeliveries(wsDir) {
  const dir = deliveriesDir(wsDir);
  if (!isDir(dir)) return [];
  return readdirSync(dir).filter((d) => DELIVERY_ID.test(d) && isFile(path.join(dir, d, DELIVERY_FILE))).sort()
    .map((id) => readDelivery(wsDir, id));
}

export function deliveryPath(wsDir, id) {
  return path.join(deliveriesDir(wsDir), id, DELIVERY_FILE);
}

/** A delivery by id — or by its number alone (`1`, `0001`). Null when absent. */
export function resolveDeliveryId(wsDir, ref) {
  if (!ref) return null;
  if (DELIVERY_ID.test(ref) && isFile(deliveryPath(wsDir, ref))) return ref;
  if (/^\d+$/.test(ref)) {
    const prefix = padNumber(Number(ref)) + "-";
    return listDeliveries(wsDir).find((d) => d.id.startsWith(prefix))?.id ?? null;
  }
  return null;
}

export function readDelivery(wsDir, id) {
  // CRLF on a Windows checkout: a `$` would leave the \r in the title.
  const text = read(deliveryPath(wsDir, id)).replace(/\r\n/g, "\n");
  const title = text.match(/^#\s+Delivery\s+\S+\s+[—-]\s+(.+)$/m)?.[1]?.trim() ?? id;
  const projects = (listHeader(text, "Projects") ?? "").split(",").map((s) => s.trim()).filter((s) => s && s !== "—");
  return {
    id, title, text,
    status: (listHeader(text, "Status") ?? "open").toLowerCase(),
    date: listHeader(text, "Date") ?? null,
    closed: listHeader(text, "Closed") ?? null,
    ref: listHeader(text, "Ref") ?? "—",
    projects,
  };
}

export function nextDeliveryId(wsDir, title) {
  const numbers = listDeliveries(wsDir).map((d) => Number(d.id.slice(0, 4)));
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1;
  return `${padNumber(next)}-${slugify(title).slice(0, 40).replace(/-+$/, "") || "delivery"}`;
}

/** Rewrite one list header of a delivery (adding it when absent). */
export function setDeliveryHeader(wsDir, id, name, value) {
  const p = deliveryPath(wsDir, id);
  let text = read(p);
  const next = setHeader(text, name, value);
  if (next !== null) text = next;
  else text = text.replace(/^(- \*\*Projects:\*\*[^\r\n]*)/m, `$1\n- **${name}:** ${value}`);
  write(p, withEol(text, eolOf(read(p))), { force: true });
}

/**
 * Projects ranked against a delivery's text — how many of its terms each
 * project's name, role, description and capability names share. A hint for
 * the orchestrator, never a decision (ADR 0005): `delivery route` is where
 * the projects are chosen.
 */
export function rankProjects(wsDir, ws, text) {
  const want = new Set(terms(text));
  const out = [];
  for (const p of ws.projects) {
    const caps = capabilityNames(wsDir, p);
    const words = new Set(terms([p.name, p.role, p.about, ...caps].join(" ")));
    const shared = [...want].filter((t) => words.has(t));
    out.push({ project: p, score: shared.length, shared, capabilities: caps });
  }
  return out.sort((a, b) => b.score - a.score || a.project.name.localeCompare(b.project.name));
}

function capabilityNames(wsDir, project) {
  const specs = path.join(artifactRootOf(wsDir, project), ".doctrina", "specs");
  if (!isDir(specs)) return [];
  return readdirSync(specs).filter((d) => isFile(path.join(specs, d, "spec.md")));
}

/** The projects in dependency order: a project after every project it depends on. */
export function dependencyOrder(ws, names) {
  const byName = new Map(ws.projects.map((p) => [p.name, p]));
  const out = [];
  const seen = new Set();
  const visit = (name, trail) => {
    if (seen.has(name) || trail.has(name)) return;
    trail.add(name);
    for (const dep of byName.get(name)?.dependsOn ?? []) if (names.includes(dep)) visit(dep, trail);
    seen.add(name);
    out.push(name);
  };
  for (const n of names) visit(n, new Set());
  return out;
}

/**
 * The changes each routed project carries for this delivery — open ones in
 * `changes/`, closed ones in `changes/archive/` — read from the projects.
 */
export function deliveryChanges(wsDir, ws, delivery) {
  const out = [];
  for (const name of delivery.projects) {
    const project = ws.projects.find((p) => p.name === name);
    if (!project) {
      out.push({ project: name, missing: "not registered in the workspace", changes: /** @type {any[]} */ ([]) });
      continue;
    }
    const changesDir = path.join(artifactRootOf(wsDir, project), ".doctrina", "changes");
    const changes = /** @type {any[]} */ ([]);
    for (const { dir, archived } of [{ dir: changesDir, archived: false }, { dir: path.join(changesDir, "archive"), archived: true }]) {
      if (!isDir(dir)) continue;
      for (const entry of readdirSync(dir).sort()) {
        const proposal = path.join(dir, entry, "proposal.md");
        if (entry === "archive" || !isFile(proposal)) continue;
        const text = read(proposal);
        if ((listHeader(text, "Delivery") ?? "").trim() !== delivery.id) continue;
        const tasks = path.join(dir, entry, "tasks.md");
        const progress = isFile(tasks) ? checklistProgress(read(tasks)) : { total: 0, done: 0, placeholders: 0 };
        changes.push({
          id: archived ? entry.replace(/^\d{4}-\d{2}-\d{2}-/, "") : entry,
          archived,
          status: archived ? "archived" : (listHeader(text, "Status") ?? "proposed").toLowerCase(),
          tasksDone: progress.done, tasksTotal: progress.total,
          // Scaffold boxes no one wrote (third audit, change 0234): counted
          // as tasks, they read "3 tasks left — hand the next card" for a
          // change whose card command answers that none is written.
          placeholders: progress.placeholders ?? 0,
        });
      }
    }
    // Abandoned for this delivery: the ledger keeps the delivery's id (change 0234).
    const ledger = path.join(changesDir, "archive", "LEDGER.md");
    const abandoned = isFile(ledger)
      ? parseLedger(read(ledger)).entries.filter((e) => e.kind === "abandoned" && new RegExp(`\\(delivery ${delivery.id}\\)\\s*$`).test(e.title))
        .map((e) => ({ id: e.id, reason: e.title.replace(/^abandoned\s*(—\s*)?/i, "").replace(/\s*\(delivery [^)]*\)\s*$/, "") }))
      : [];
    out.push({ project: name, path: project.path, absent: !isDir(project.path), changes, abandoned });
  }
  return out;
}

/** A section's own text: comments and blank lines removed. Empty string when absent. */
export function sectionText(text, heading) {
  const lines = String(text).replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n");
  const at = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (at < 0) return "";
  const out = [];
  for (const l of lines.slice(at + 1)) {
    if (/^## /.test(l)) break;
    if (l.trim()) out.push(l.trim());
  }
  return out.join("\n");
}

/** Days between two YYYY-MM-DD dates, or null. */
export function daysBetween(from, to) {
  const a = Date.parse(String(from ?? "") + "T00:00:00Z");
  const b = Date.parse(String(to ?? "") + "T00:00:00Z");
  return Number.isNaN(a) || Number.isNaN(b) ? null : Math.round((b - a) / 86400000);
}

/**
 * The record a delivery keeps of its own work (change 0224): the story it
 * came from, every Release claim ticked, and at least one line of what was
 * watched after the release. The changes prove the code; these prove the
 * delivery reached its users and was looked at once it had.
 */
export function recordBlockers(delivery) {
  const out = [];
  if (sectionText(delivery.text, "Story") === "") out.push("## Story is empty — copy the tracker item's story and acceptance criteria, verbatim");
  // The same boxes `delivery tick` lists and ticks — one reader, so a box
  // the check holds you to is always one the CLI can tick.
  for (const box of releaseBoxes(delivery.text).filter((b) => !b.checked)) {
    out.push(`## Release: unticked — ${box.text} (tick it once proven, or record why it does not apply: \`doctrina delivery tick ${delivery.id} ${box.ordinal} --na "<reason>"\`)`);
  }
  if (sectionText(delivery.text, "Observability") === "") out.push(`## Observability is empty — record what was watched after the release (monitor, dashboard or query, the window, what it showed): \`doctrina delivery observe ${delivery.id} "<what was watched>"\`, or, with nothing deployed to watch, \`--na "<reason>"\``);
  return out;
}

/**
 * The text with one line added under `## Observability` (change 0346): what
 * was watched after the release — the monitor, dashboard or query, the
 * window, what it showed. With `na`, the line says why nothing was watched
 * ("n/a: local work, no deployment"), the way a Release box records it.
 * Agents filled the section with `cat >>` — the one part of the delivery
 * that had no command.
 * @param {string} text
 * @param {string} value
 * @param {{ na?: boolean }} [opts]
 * @returns {{ text: string, line: string } | { error: string }}
 */
export function observe(text, value, { na = false } = {}) {
  const v = String(value ?? "").trim().replace(/^[-*]\s+/, "");
  if (v === "") return { error: na ? "--na needs the reason nothing was watched" : "observe needs what was watched" };
  const line = `- ${na ? `n/a: ${v}` : v}`;
  const res = sectionOp(String(text).replace(/\r\n/g, "\n"), "Observability", line, false);
  if ("error" in res && res.error) return { error: res.error.replace(/^append-section: /, "").replace(/the spec's sections/, "the delivery's sections") };
  return { text: /** @type {{ text: string }} */ (res).text, line };
}

/**
 * Everything that keeps a delivery from closing. Each routed project must
 * carry at least one change for it, and every such change must be archived;
 * the delivery's own record must be written (recordBlockers).
 */
export function deliveryBlockers(wsDir, ws, delivery) {
  const blockers = [];
  if (delivery.projects.length === 0) blockers.push("no project routed — `doctrina delivery route <id> <a,b>`");
  for (const row of deliveryChanges(wsDir, ws, delivery)) {
    if (row.missing) blockers.push(`${row.project}: ${row.missing}`);
    else if (row.absent) blockers.push(`${row.project}: the repository is not at ${row.path} — \`doctrina workspace attach ${row.project} --path <dir>\``);
    else if (row.changes.length === 0 && row.abandoned?.length) blockers.push(`${row.project}: its change ${row.abandoned.map((a) => a.id).join(", ")} was abandoned — re-route the delivery without ${row.project}, or open a new change there with \`doctrina work "<title>" --delivery ${delivery.id}\``);
    else if (row.changes.length === 0) blockers.push(`${row.project}: no change carries this delivery — open one there with \`doctrina work "<title>" --delivery ${delivery.id}\``);
    else for (const ch of row.changes.filter((x) => !x.archived)) {
      blockers.push(`${row.project}: change ${ch.id} is ${ch.status} (${ch.tasksDone}/${ch.tasksTotal} tasks) — close it there with \`doctrina close ${ch.id}\``);
    }
  }
  blockers.push(...recordBlockers(delivery));
  return blockers;
}

/**
 * The `## Release` boxes of a delivery, in order, with their line index in
 * the LF-normalised text (change 0226). The other sections are prose the
 * planner writes; these are claims, and a claim is ticked through the CLI.
 */
export function releaseBoxes(text) {
  // One owner for the box grammar (ADR 0021): the document model reads the
  // boxes; a box inside a comment is the template's example, not a claim.
  const lf = String(text).replace(/\r\n/g, "\n");
  return parseChecklist(maskComments(lf), { section: "Release" })
    .filter((b) => b.section === "Release")
    .map((b, i) => ({ ordinal: i + 1, line: b.line, checked: b.checked, text: b.text }));
}

/**
 * The text with the given Release boxes ticked (all when `ordinals` is
 * "all"). With `na`, each is ticked as not applicable and says why (change
 * 0286): a delivery done locally has no pipeline to run green and no target
 * environment, and ticking those claims would be false — the box records
 * "n/a: <reason>" instead, which the reader of the delivery can judge.
 * @param {string} text
 * @param {"all" | number[]} ordinals
 * @param {string} [na]
 */
export function tickRelease(text, ordinals, na = "") {
  const lines = String(text).replace(/\r\n/g, "\n").split("\n");
  for (const box of releaseBoxes(text)) {
    if (ordinals === "all" || ordinals.includes(box.ordinal)) {
      lines[box.line] = lines[box.line].replace(/\[\s\]/, "[x]");
      if (na && !/— n\/a: /.test(lines[box.line])) lines[box.line] = `${lines[box.line].replace(/\s+$/, "")} — n/a: ${na}`;
    }
  }
  return lines.join("\n");
}

/**
 * Projects a delivery cannot be routed to yet (change 0226): one whose
 * repository is missing, or one still `pending` — no spec to write a delta
 * against, so the change opened there would have nothing to change.
 * @returns {{ name: string, state: string, reason: string, path: string }[]}
 */
export function unroutable(wsDir, ws, names) {
  const out = [];
  for (const name of names) {
    const project = ws.projects.find((p) => p.name === name);
    if (!project) continue;
    const st = projectState(wsDir, project);
    if (st.state !== "ready") out.push({ name, state: st.state, reason: st.reason, path: project.path });
  }
  return out;
}

/**
 * Open changes in a routed repository that do NOT belong to this delivery
 * (change 0226). Each is a second writer the planner must sequence: one
 * writer per repository at a time holds across deliveries too.
 * @returns {{ project: string, id: string, delivery: string|null }[]}
 */
export function otherWriters(wsDir, ws, delivery) {
  const out = [];
  for (const name of delivery.projects) {
    const project = ws.projects.find((p) => p.name === name);
    if (!project) continue;
    const changesDir = path.join(artifactRootOf(wsDir, project), ".doctrina", "changes");
    if (!isDir(changesDir)) continue;
    for (const entry of readdirSync(changesDir).sort()) {
      const proposal = path.join(changesDir, entry, "proposal.md");
      if (entry === "archive" || !isFile(proposal)) continue;
      const of = (listHeader(read(proposal), "Delivery") ?? "").trim() || null;
      if (of !== delivery.id) out.push({ project: name, id: entry, delivery: of });
    }
  }
  return out;
}
