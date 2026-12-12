// @ts-check
import process from "node:process";
import path from "node:path";
import { existsSync, readdirSync } from "node:fs";
import { git, GIT_STATE } from "../lib/git.js";
import { eolOf, read, relPath, withEol, write } from "../lib/fs-ops.js";
import { flagBool, flagString } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { emitJson } from "../lib/json-out.js";
import { suggest } from "../lib/suggest.js";
import { today } from "../lib/dates.js";
import { EXIT, PreconditionError } from "../lib/exit-codes.js";
import { readTemplate, substitute } from "../lib/templates.js";
import { renderPlaybook } from "../lib/playbook.js";
import { absorbCommand, artifactRootOf, findWorkspace, readWorkspace } from "../lib/workspace.js";
import { cardLines, taskCard } from "../lib/task-card.js";
import { sectionOp } from "../lib/spec-ops.js";
import {
  deliveryBlockers, deliveryChanges, deliveryPath, dependencyOrder, listDeliveries, nextDeliveryId,
  rankProjects, readDelivery, resolveDeliveryId, setDeliveryHeader, daysBetween, recordBlockers,
  releaseBoxes, tickRelease, unroutable, otherWriters, observe,
} from "../lib/delivery.js";
import { cdThen, qarg } from "../lib/shell.js";

// `doctrina delivery` — one item of work across repositories (ADR 0030).
// Decisions in lib/delivery.js; this module renders them.

const SUBCOMMANDS = ["new", "route", "list", "status", "tick", "observe", "check", "close"];

export const flags = { boolean: ["json", "all", "force", "cards"], string: ["ref", "projects", "date", "na", "story"] };
// `delivery status` builds its own payload (change 0234); the rest answer in the envelope.
export const jsonNative = (/** @type {string[]} */ args) => args[0] === "status";

export async function run(positional, flags) {
  const sub = positional[0];
  if (!SUBCOMMANDS.includes(sub)) {
    console.error(c.red("error:") + ` unknown delivery subcommand "${sub ?? ""}"`);
    const guess = suggest(sub, SUBCOMMANDS);
    console.error(c.gray("hint: ") + (guess ? `did you mean \`doctrina delivery ${guess}\`?` : `available: ${SUBCOMMANDS.join(", ")}`));
    return EXIT.USAGE;
  }
  const found = findWorkspace(process.cwd());
  if (!found) {
    throw new PreconditionError("a delivery lives in a workspace, and none was found here", "doctrina workspace init <dir>");
  }
  const wsDir = found.dir;
  const ws = readWorkspace(wsDir);
  if (sub === "new") return deliveryNew(wsDir, ws, positional.slice(1).join(" ").trim(), flags);
  if (sub === "list") return deliveryList(wsDir, ws);
  const id = resolveDeliveryId(wsDir, positional[1]);
  if (!id) {
    console.error(c.red("error:") + ` no delivery "${positional[1] ?? ""}" in this workspace`);
    console.error(c.gray("hint: ") + "`doctrina delivery list` shows them");
    return EXIT.USAGE;
  }
  if (sub === "route") return deliveryRoute(wsDir, ws, id, positional[2] ?? flagString(flags, "projects"), flags);
  if (sub === "tick") return deliveryTick(wsDir, id, positional.slice(2), flags);
  if (sub === "observe") return deliveryObserve(wsDir, id, positional.slice(2).join(" "), flags);
  if (sub === "status") return deliveryStatus(wsDir, ws, id, flagBool(flags, "json", false), flagBool(flags, "cards", false));
  if (sub === "check") return deliveryCheck(wsDir, ws, id);
  return deliveryClose(wsDir, ws, id, flags);
}

function parseProjects(ws, raw) {
  const names = String(raw ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const unknown = names.filter((n) => !ws.projects.some((p) => p.name === n));
  return { names, unknown };
}

// A project with no spec, or whose repository is gone, cannot take a change
// for the delivery yet (change 0226). Refused unless --force, naming the fix.
function refuseUnroutable(wsDir, ws, names, flags) {
  const blocked = unroutable(wsDir, ws, names);
  if (blocked.length === 0 || flagBool(flags, "force", false)) return false;
  for (const b of blocked) {
    console.error(c.red("error:") + ` ${b.name} is ${b.state} (${b.reason}) — a change there would have no spec to change`);
    console.error(c.gray("hint: ") + (b.state === "missing"
      ? `point the workspace at the clone: \`doctrina workspace attach ${b.name} --path <dir>\``
      : `absorb it first: \`${absorbCommand(b, b.reason)}\` — or route anyway with --force`));
  }
  return true;
}

function deliveryNew(wsDir, ws, title, flags) {
  if (!title) {
    console.error(c.red("error:") + " delivery new needs a title");
    console.error(c.gray("hint: ") + 'doctrina delivery new "Login screen" --ref SHOP-123');
    return EXIT.USAGE;
  }
  if (ws.projects.length === 0) {
    throw new PreconditionError("the workspace has no project to deliver into", "doctrina workspace add <path>");
  }
  const { names, unknown } = parseProjects(ws, flagString(flags, "projects"));
  if (unknown.length > 0) {
    console.error(c.red("error:") + ` --projects names no registered project: ${unknown.join(", ")}`);
    return EXIT.USAGE;
  }
  if (refuseUnroutable(wsDir, ws, names, flags)) return EXIT.PRECONDITION;
  const id = nextDeliveryId(wsDir, title);
  const ref = flagString(flags, "ref") ?? "—";
  const ordered = dependencyOrder(ws, names);
  const tpl = readTemplate(wsDir, "delivery.md.template");
  const file = deliveryPath(wsDir, id);
  let body = substitute(tpl.body, {
    DELIVERY_ID: id, DELIVERY_TITLE: title, DATE: flagString(flags, "date") ?? today(),
    DELIVERY_REF: ref, DELIVERY_PROJECTS: ordered.length ? ordered.join(", ") : "—",
  });
  // --story (change 0338, round 6): with no tracker, the human's request is
  // the story — written under ## Story, verbatim, instead of by awk.
  const story = flagString(flags, "story");
  if (story && story.trim()) {
    const res = sectionOp(body, "Story", story.trim(), true);
    if (!res.error) body = res.text;
  }
  write(file, body);
  console.log(c.green("created") + ` ${relPath(wsDir, file)}` + (story && story.trim() ? c.gray(" (## Story written)") : ""));
  console.log("");
  console.log(renderPlaybook(wsDir, "delivery", playbookTokens(wsDir, ws, readDelivery(wsDir, id))));
  return EXIT.OK;
}

function playbookTokens(wsDir, ws, delivery) {
  const ranked = rankProjects(wsDir, ws, `${delivery.title} ${delivery.ref}`);
  const routing = delivery.projects.length > 0
    ? `       routed: ${dependencyOrder(ws, delivery.projects).join(" → ")} — already routed; \`doctrina delivery route ${delivery.id} <a,b>\` only to change it`
    : ranked.map(({ project, score, shared }) =>
      `       ${c.cyan(project.name.padEnd(16))} ${score > 0 ? `shares ${shared.join(", ")}` : c.gray("no shared term")}`
      + c.gray(` · ${project.role || "no role"}${project.dependsOn?.length ? ` · depends on ${project.dependsOn.join(", ")}` : ""}`)).join("\n");
  const tools = ws.tools.filter((t) => t.enabled !== false);
  return {
    DELIVERY_ID: delivery.id,
    DELIVERY_TITLE: delivery.title,
    DELIVERY_TITLE_ARG: qarg(delivery.title),
    DELIVERY_REF: delivery.ref === "—" ? "(no --ref given: the human's request is the item — copy it as the story)" : delivery.ref,
    DELIVERY_FILE: relPath(wsDir, deliveryPath(wsDir, delivery.id)),
    ROUTING: routing,
    TOOLS: tools.length === 0 ? "" : "   Tools this workspace declares:\n" + tools.map((t) =>
      `       ${c.cyan(t.name.padEnd(12))} ${t.access === "write" ? "read/write (writes need the human)" : "read-only"} — ${t.purpose || t.server}`).join("\n"),
  };
}

function deliveryRoute(wsDir, ws, id, raw, flags) {
  const { names, unknown } = parseProjects(ws, raw);
  if (names.length === 0) {
    console.error(c.red("error:") + " delivery route needs the projects, comma-separated");
    console.error(c.gray("hint: ") + `doctrina delivery route ${id} back-end,front-core`);
    return EXIT.USAGE;
  }
  if (unknown.length > 0) {
    console.error(c.red("error:") + ` no registered project named ${unknown.join(", ")}`);
    return EXIT.USAGE;
  }
  if (refuseUnroutable(wsDir, ws, names, flags)) return EXIT.PRECONDITION;
  // Routing a project OUT while it carries an open change for the delivery
  // (third audit, change 0234) orphaned the change: it kept its Delivery
  // header, the delivery stopped seeing it, and the delivery could close
  // around work still in flight.
  const before = readDelivery(wsDir, id);
  const dropped = before.projects.filter((n) => !names.includes(n));
  const carrying = deliveryChanges(wsDir, ws, { ...before, projects: dropped })
    .flatMap((row) => row.changes.filter((ch) => !ch.archived).map((ch) => ({ project: row.project, id: ch.id })));
  if (carrying.length > 0 && !flagBool(flags, "force", false)) {
    for (const x of carrying) {
      console.error(c.red("error:") + ` ${x.project} carries ${x.id} for ${id} — routing it out would orphan the change`);
    }
    console.error(c.gray("hint: ") + `close or abandon it there first (\`doctrina change abandon <id> --reason "<why>" --force\`), or pass --force to route it out anyway`);
    return EXIT.PRECONDITION;
  }
  const ordered = dependencyOrder(ws, names);
  setDeliveryHeader(wsDir, id, "Projects", ordered.join(", "));
  const d = readDelivery(wsDir, id);
  console.log(c.green("routed") + ` ${id} → ${ordered.join(" → ")}` + c.gray(" (dependencies first)"));
  for (const x of carrying) console.log(c.yellow("warn") + ` ${x.project}'s ${x.id} still names ${id} in its Delivery header — routed out with --force`);
  console.log("");
  const rows = deliveryChanges(wsDir, ws, d);
  console.log("Open one change in each, in this order:");
  for (const name of ordered) {
    const p = ws.projects.find((x) => x.name === name);
    const has = rows.find((r) => r.project === name)?.changes ?? [];
    if (has.length > 0) console.log("  " + c.gray(`${name} already carries ${has.map((ch) => ch.id).join(", ")}`));
    else console.log("  " + c.cyan(cdThen(p?.path ?? "", `doctrina work ${qarg(d.title)} --delivery ${id}`)));
  }
  return EXIT.OK;
}

function deliveryList(wsDir, ws) {
  const all = listDeliveries(wsDir);
  if (all.length === 0) {
    console.log(c.gray("no delivery yet — `doctrina delivery new \"<title>\" --ref <tracker-id>`"));
    return EXIT.OK;
  }
  for (const d of all) {
    const rows = deliveryChanges(wsDir, ws, d);
    const changes = rows.flatMap((r) => r.changes);
    const closed = changes.filter((ch) => ch.archived).length;
    const colour = d.status === "closed" ? c.green : c.yellow;
    const days = daysBetween(d.date, d.status === "closed" ? d.closed : today());
    const age = days === null ? "" : d.status === "closed" ? `, lead time ${days}d` : `, open ${days}d`;
    console.log(`  ${c.cyan(d.id.padEnd(30))} ${colour(d.status.padEnd(7))} ${d.ref.padEnd(12)} ${d.projects.join(", ") || "—"}` +
      c.gray(`  ${closed}/${changes.length} changes closed${age}`));
  }
  const leads = all.filter((d) => d.status === "closed").map((d) => daysBetween(d.date, d.closed)).filter((n) => n !== null).sort((a, b) => a - b);
  if (leads.length > 0) {
    console.log("");
    console.log(c.gray(`${leads.length} closed · median lead time ${leads[Math.floor((leads.length - 1) / 2)]}d · longest ${leads[leads.length - 1]}d`));
  }
  return EXIT.OK;
}

function deliveryStatus(wsDir, ws, id, json = false, cards = false) {
  const d = readDelivery(wsDir, id);
  // A structured payload for the planner's loop (third audit, change 0234):
  // the envelope's text lines were all an agent got to branch on.
  if (json) {
    emitJson("delivery status", {
      id: d.id, title: d.title, ref: d.ref, status: d.status, date: d.date ?? null, projects: d.projects,
      rows: deliveryChanges(wsDir, ws, d).map((r) => ({
        project: r.project, path: r.path ?? null, missing: r.missing ?? null, absent: r.absent ?? false,
        changes: r.changes, abandoned: r.abandoned ?? [],
      })),
      otherWriters: otherWriters(wsDir, ws, d),
      release: releaseBoxes(d.text).map(({ ordinal, checked, text }) => ({ ordinal, checked, text })),
      blockers: deliveryBlockers(wsDir, ws, d),
    });
    return EXIT.OK;
  }
  console.log(c.bold(`Delivery ${d.id}`) + ` — ${d.title}` + c.gray(` (${d.status}, ref ${d.ref}, opened ${d.date ?? "?"})`));
  console.log("");
  for (const row of deliveryChanges(wsDir, ws, d)) {
    console.log(`  ${c.cyan(row.project)}${row.path ? c.gray(" " + row.path) : ""}`);
    if (row.missing) console.log(c.red(`    ${row.missing}`));
    // A repository that moved: a `cd` into its old path fails (change 0234).
    else if (row.absent) console.log(c.red("    repository not at its path") + c.gray(` — doctrina workspace attach ${row.project} --path <dir>`));
    else if (row.changes.length === 0 && row.abandoned?.length) console.log(c.yellow(`    abandoned ${row.abandoned.map((a) => a.id).join(", ")}`) + c.gray(` — re-route without ${row.project}, or ${cdThen(row.path, `doctrina work ${qarg(d.title)} --delivery ${d.id}`)}`));
    else if (row.changes.length === 0) console.log(c.yellow("    no change yet") + c.gray(` — ${cdThen(row.path, `doctrina work ${qarg(d.title)} --delivery ${d.id}`)}`));
    for (const ch of row.changes) {
      const colour = ch.archived ? c.green : c.yellow;
      console.log(`    ${colour(ch.status.padEnd(9))} ${ch.id}` + c.gray(`  tasks ${ch.tasksDone}/${ch.tasksTotal}`));
      // The card is read from inside the repository (change 0226): from the
      // workspace root there is no .doctrina/ to read it from.
      if (!ch.archived && ch.placeholders > 0) console.log(c.gray(`              tasks not written yet (placeholders): ${cdThen(row.path, `doctrina work --resume ${ch.id}`)}`));
      else if (!ch.archived && ch.tasksDone < ch.tasksTotal) console.log(c.gray(`              next card: ${cdThen(row.path, `doctrina change card ${ch.id}`)}`));
      // The dossier of an archived change (change 0369), gathered here for
      // the delivery's reviewer.
      if (ch.archived && row.path) {
        const project = ws.projects.find((x) => x.name === row.project);
        const root = project ? artifactRootOf(wsDir, project) : null;
        const archiveDir = root ? path.join(root, ".doctrina", "changes", "archive") : null;
        const folder = archiveDir && existsSync(archiveDir) ? readdirSync(archiveDir).find((n) => n.endsWith(`-${ch.id}`) && existsSync(path.join(archiveDir, n, "dossier.md"))) : null;
        if (folder) console.log(c.gray(`              dossier: ${path.join(row.path, ".doctrina", "changes", "archive", folder, "dossier.md")}`));
      }
    }
  }
  const others = otherWriters(wsDir, ws, d);
  if (others.length > 0) {
    console.log("");
    console.log(c.yellow("  one writer per repository:") + c.gray(" these changes are open in the same repositories — sequence them, never two writers at once"));
    for (const o of others) console.log(c.gray(`    ${o.project}: ${o.id}${o.delivery ? ` (delivery ${o.delivery})` : " (no delivery)"}`));
  }
  const record = recordBlockers(d);
  if (record.length > 0) {
    console.log(`  ${c.cyan("record")}`);
    for (const r of record) console.log(c.yellow("    ") + r);
  }
  // --cards (change 0276, ADR 0041): the next task card of every open
  // change, read from its repository and printed here. The orchestrator
  // saw each repository's state and a command to read its card — and, in
  // two dogfood rounds, never the card itself.
  if (cards) {
    for (const row of deliveryChanges(wsDir, ws, d)) {
      const project = ws.projects.find((x) => x.name === row.project);
      if (!project || row.missing || row.absent) continue;
      for (const ch of row.changes) {
        if (ch.archived || ch.placeholders > 0 || ch.tasksDone >= ch.tasksTotal) continue;
        const root = artifactRootOf(wsDir, project);
        const { card, reason } = taskCard(root, ch.id);
        console.log("");
        console.log(c.gray(`──── ${row.project} · ${ch.id} — the executor's next card (run it from ${row.path})`));
        if (!card) { console.log(c.gray(reason ?? "no card")); continue; }
        for (const line of cardLines(card, row.path ?? root)) console.log(line);
      }
    }
  }
  const blockers = deliveryBlockers(wsDir, ws, d);
  console.log("");
  console.log(d.status === "closed"
    ? c.gray(`closed — nothing left to do for ${d.id}`)
    : blockers.length === 0
    ? c.green("ready to close") + ` — doctrina delivery close ${d.id}`
    : c.gray(`${blockers.length} thing${blockers.length === 1 ? "" : "s"} before the close — doctrina delivery check ${d.id}`));
  return EXIT.OK;
}

// The Release claims are ticked through the CLI, like a change's boxes
// (change 0226): Story, Sources, Plan and Observability are prose the planner
// writes; a Release box is a claim `delivery check` holds it to.
function deliveryTick(wsDir, id, args, flags) {
  const file = deliveryPath(wsDir, id);
  const text = read(file);
  const boxes = releaseBoxes(text);
  if (boxes.length === 0) {
    console.log(c.gray(`${id} has no box under ## Release`));
    return EXIT.OK;
  }
  const all = flagBool(flags, "all", false);
  if (!all && args.length === 0 && flags.has("na")) {
    // --na names a reason for boxes; with none named it is a mistake, not a
    // request for the list (change 0297).
    console.error(c.red("error:") + ` --na needs the boxes it applies to: \`doctrina delivery tick ${id} <n...> --na "<reason>"\` (or --all)`);
    return EXIT.USAGE;
  }
  if (!all && args.length === 0) {
    console.log(c.bold(`Release boxes in ${id}`) + c.gray(` (${boxes.filter((b) => !b.checked).length} of ${boxes.length} unticked):`));
    for (const b of boxes) console.log(`  ${String(b.ordinal).padStart(2)}. [${b.checked ? "x" : " "}] ${b.text}`);
    console.log(c.gray("tick: ") + c.cyan(`doctrina delivery tick ${id} <n...>`) + c.gray(" · all: ") + c.cyan(`doctrina delivery tick ${id} --all`) + c.gray(" · does not apply (local work): ") + c.cyan(`doctrina delivery tick ${id} <n> --na "<reason>"`));
    return EXIT.OK;
  }
  const ordinals = all ? "all" : args.map(Number);
  if (ordinals !== "all") {
    const bad = args.filter((a, i) => !Number.isInteger(ordinals[i]) || ordinals[i] < 1 || ordinals[i] > boxes.length);
    if (bad.length > 0) {
      console.error(c.red("error:") + ` no Release box ${bad.join(", ")} (1..${boxes.length} — \`doctrina delivery tick ${id}\` lists them)`);
      return EXIT.USAGE;
    }
  }
  // Count what this call changes: a box already ticked, or named twice, is
  // not news, and "ticked 2" for one new tick is a claim the file contradicts.
  const fresh = boxes.filter((b) => !b.checked && (ordinals === "all" || ordinals.includes(b.ordinal)));
  const na = (flagString(flags, "na") ?? "").trim();
  if (flags.has("na") && na === "") {
    console.error(c.red("error:") + " --na needs the reason the box does not apply, e.g. --na \"local work: no pipeline, tests run with npm test\"");
    return EXIT.USAGE;
  }
  if (fresh.length > 0) write(file, withEol(tickRelease(text, ordinals, na), eolOf(text)), { force: true });
  const n = fresh.length;
  console.log(n === 0
    ? c.gray(`nothing to tick in ${id} — every named Release box is already ticked`)
    : c.green("ticked") + ` Release box${n === 1 ? "" : "es"} ${fresh.map((b) => b.ordinal).join(", ")} in ${id}${na ? ` as not applicable — n/a: ${na}` : ""}`);
  return EXIT.OK;
}

// The Observability record through the CLI (change 0346, dogfood round 7):
// the planner appended it with `cat >>`, the one part of the delivery with
// no command, against "do not edit the markdown by hand".
function deliveryObserve(wsDir, id, value, flags) {
  const file = deliveryPath(wsDir, id);
  const text = read(file);
  const d = readDelivery(wsDir, id);
  if (d.status === "closed") {
    console.error(c.red("error:") + ` ${id} is closed (${d.closed ?? "?"}) — its record is history; a new observation belongs to a new delivery`);
    return EXIT.PRECONDITION;
  }
  const na = flagString(flags, "na");
  if (na !== undefined && value.trim() !== "") {
    console.error(c.red("error:") + ` give what was watched or --na "<reason>", not both`);
    return EXIT.USAGE;
  }
  const res = observe(text, na ?? value, { na: na !== undefined });
  if ("error" in res) {
    console.error(c.red("error:") + ` ${res.error}`);
    console.error(c.gray("hint: ") + `doctrina delivery observe ${id} "Grafana checkout p95 and error rate, 24h after the release: flat" — or, with nothing deployed to watch, --na "local work, no environment"`);
    return EXIT.USAGE;
  }
  write(file, withEol(res.text, eolOf(text)), { force: true });
  console.log(c.green("recorded") + ` under ## Observability in ${id}: ${res.line.replace(/^-\s+/, "")}`);
  console.log(c.gray("next: ") + c.cyan(`doctrina delivery check ${id}`));
  return EXIT.OK;
}

function deliveryCheck(wsDir, ws, id) {
  const d = readDelivery(wsDir, id);
  const blockers = deliveryBlockers(wsDir, ws, d);
  if (blockers.length === 0) {
    console.log(c.green("ok") + ` ${id} is ready to close: doctrina delivery close ${id}`);
    return EXIT.OK;
  }
  for (const b of blockers) console.log(c.red("✗ ") + b);
  console.log("");
  console.log(c.red("fail") + ` ${blockers.length} blocker${blockers.length === 1 ? "" : "s"}`);
  return EXIT.GATE;
}

function deliveryClose(wsDir, ws, id, flags) {
  const d = readDelivery(wsDir, id);
  if (d.status === "closed") {
    console.log(c.gray(`${id} is already closed (${d.closed ?? "?"})`));
    return EXIT.OK;
  }
  if (deliveryCheck(wsDir, ws, id) !== EXIT.OK) return EXIT.GATE;
  const date = flagString(flags, "date") ?? today();
  setDeliveryHeader(wsDir, id, "Status", "closed");
  setDeliveryHeader(wsDir, id, "Closed", date);
  console.log(c.green("closed") + ` ${id}`);
  console.log(`Tell the human: delivery ${id} is closed — ${d.projects.length} project${d.projects.length === 1 ? "" : "s"} (${d.projects.join(", ")}); record at ${relPath(wsDir, deliveryPath(wsDir, id))}. Commit the workspace.`);
  // The workspace versions the context, never the code (change 0297): a
  // planner committed the workspace and left both repositories' code
  // uncommitted, and nothing said so.
  for (const name of d.projects) {
    const project = ws.projects.find((p) => p.name === name);
    if (!project) continue;
    const st = git(project.path, ["status", "--porcelain"]);
    // The paths, not a count (change 0330): "2 uncommitted paths" sent the
    // planner to run `git status` in each repository to learn which.
    // From stdout, not `lines`: those are trimmed, and a porcelain line
    // starting with its blank status column (" M src/x.js") lost its first
    // character to slice(3) — `rc/x.js` (round 6 of the dogfood).
    const paths = st.state === GIT_STATE.OK ? st.stdout.split(/\r?\n/).filter((l) => l.trim() !== "").map((l) => l.slice(3).trim()) : [];
    if (paths.length > 0) {
      const shown = paths.slice(0, 10).join(", ") + (paths.length > 10 ? `, +${paths.length - 10} more` : "");
      console.log(c.yellow("note:") + ` ${name} has ${paths.length} uncommitted path${paths.length === 1 ? "" : "s"} at ${project.path}: ${shown} — commit the code there (${cdThen(project.path, "git status")}); the workspace keeps only the context`);
    }
  }
  return EXIT.OK;
}

export const help = `
Usage: doctrina delivery <new|route|list|status|tick|observe|check|close> [options]

One item of work across repositories (ADR 0030) — a story, a screen, a fix.
It lives in the workspace's deliveries/ and holds what no single repository
owns. Each project it touches gets ONE change, opened there with
\`doctrina work "<title>" --delivery <id>\`; the delivery's state is read
from those changes, never copied into it.

  new "<title>" [--ref <tracker-id>] [--story "<text>"] [--projects <a,b>] [--force]
      Create deliveries/<NNNN-slug>/delivery.md and print the orchestration
      playbook: read the story, route, open one change per repository,
      delegate the task cards, close each change, release, watch, close.
      Without --projects it ranks the workspace's projects against the title.
      --story writes the story under ## Story, verbatim — the human's request
      when there is no tracker item.
  route <id> <a,b> [--force]
      Set the projects (dependencies first) and print the \`work\` line for each.
      A project still pending (no spec) or missing is refused — absorb it with
      \`doctrina intake --from-code\` first, or pass --force.
      Dropping a project that carries an open change for the delivery is
      refused too — close or abandon the change there first, or --force.
  list
      Every delivery with its status, ref, closed/total changes and age —
      lead time once closed, with the median over the closed ones.
  status <id> [--cards]
      Per project: the changes carrying this delivery, their state and tasks,
      the command that reads the next task card, and any other open change
      in the same repository — one writer per repository at a time.
      --cards: also print each open change's next task card, read from its
      repository — what every executor does next, from the workspace root.
      --json: the same as a payload (rows, release boxes, blockers).
  tick <id> [<n>... | --all] [--na "<reason>"]
      List the ## Release boxes, or tick them: they are claims the check
      holds you to, so they are ticked through the CLI. --na ticks them as
      not applicable and writes the reason on the box — work done locally,
      with no pipeline or target environment.
  observe <id> "<what was watched>" [--na "<reason>"]
      Add a line under ## Observability: the monitor, dashboard or query,
      the window, and what it showed after the release. --na records why
      nothing was watched (work done locally, nothing deployed). Each call
      adds a line; a closed delivery is refused. Text starting with "-" is
      read as a flag: write it without the dash.
  check <id>
      Exit 1 while a routed project has no change for it or one still open,
      while ## Story is empty, a ## Release box is unticked, or
      ## Observability records nothing.
  close <id> [--date <YYYY-MM-DD>]
      The check, then Status: closed and the Closed date (--date overrides
      today, as it does for the Date that \`new\` writes).

<id> is the folder name or its number (\`1\`, \`0001\`).
`;

