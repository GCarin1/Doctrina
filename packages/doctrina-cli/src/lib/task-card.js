// @ts-check
import path from "node:path";
import { isDir, isFile, read, walk } from "./fs-ops.js";
import { getSection, parseChangeTitle, parseChecklist } from "./doc-model.js";
import { listHeader, deltaCapabilities, parseAdrScope } from "./scan.js";
import { extractOps } from "./spec-ops.js";
import { findWorkspace } from "./workspace.js";
import { deliveryPath, resolveDeliveryId, sectionText } from "./delivery.js";
import { sliceSpec, withoutComments } from "./context-slice.js";
import { terms } from "./lexicon.js";
import { precedenceLine } from "./precedence.js";
import { levelOf, modelFor } from "./card-levels.js";
import { cardFiles, skillSection } from "./skill-paths.js";
import { parseRequirements } from "./requirements.js";
import { parseAcceptanceCriteria } from "./criteria.js";
import { projectedSpecs } from "./change-ops.js";

// A TASK CARD (change 0222, ADR 0030): one task of a change, carrying what
// an executor needs to do it ALONE — the task, the lines indented under it
// (files, requirement, verify command), why the change exists, and the spec
// cut to the task. A subagent does not see the planner's conversation, so
// the card is the whole of its context; a card that needs the conversation
// is a card the planner has not finished writing.

/**
 * The tasks.md boxes, each with the indented lines under it.
 * Ordinals are the same ones `change tick` uses (tasks.md comes first).
 */
export function taskBoxes(tasksText) {
  const lines = String(tasksText).replace(/\r\n/g, "\n").split("\n");
  return parseChecklist(tasksText).map((box, i) => {
    const indent = (lines[box.line].match(/^\s*/)?.[0] ?? "").length;
    const details = [];
    for (let j = box.line + 1; j < lines.length; j++) {
      const l = lines[j];
      if (l.trim() === "") {
        if (details.length) break;
        continue;
      }
      if ((l.match(/^\s*/)?.[0] ?? "").length <= indent) break;
      details.push(l.trim().replace(/^[-*]\s+/, ""));
    }
    return { ordinal: i + 1, text: box.text, checked: box.checked, placeholder: box.placeholder, details };
  });
}

/** The `Field: value` lines of a card's details, keyed by lowercased field. */
export function cardFields(details) {
  const out = {};
  for (const d of details) {
    const m = d.match(/^([A-Za-z][A-Za-z ]{0,20}):\s*(.+)$/);
    if (m) out[m[1].trim().toLowerCase()] = m[2].trim();
  }
  return out;
}

// ORDER BETWEEN CARDS (change 0359). The executor does not see the whole
// plan: when the order lives only in the planner's head, someone tests
// what does not exist yet. A card declares `After: 2, 3` — the tasks it
// waits for — and a task is RELEASED when every one of them is ticked.
// With no After line, the order of the file is a suggestion, as before.

/** The task numbers a card waits for (`After: 2, 3`), as written. */
export function afterOf(/** @type {string[]} */ details) {
  const value = /** @type {Record<string, string>} */ (cardFields(details)).after;
  if (!value) return [];
  return value.split(/[,\s]+/).map((x) => x.replace(/^(?:task\s*)?#?/i, "")).filter(Boolean).map(Number);
}

/**
 * The tasks a box still waits for: its After numbers whose boxes are not
 * ticked (or are in `alsoDone`, the tasks a run has just proven).
 * @param {ReturnType<typeof taskBoxes>} boxes
 * @param {ReturnType<typeof taskBoxes>[number]} box
 * @param {number[]} [alsoDone]
 */
export function waitingOn(boxes, box, alsoDone = []) {
  return afterOf(box.details).filter((n) => {
    const dep = boxes.find((b) => b.ordinal === n);
    return dep && !dep.checked && !alsoDone.includes(n);
  });
}

/**
 * What is wrong with the After lines of a task list: a number that names
 * no task, a task that waits for itself, a cycle.
 * @param {ReturnType<typeof taskBoxes>} boxes
 * @returns {string[]}
 */
export function afterErrors(boxes) {
  const errors = [];
  const deps = new Map(boxes.map((b) => [b.ordinal, afterOf(b.details)]));
  for (const [n, list] of deps) {
    for (const d of list) {
      if (!Number.isInteger(d) || d < 1) errors.push(`task ${n}: "After:" names "${d}", which is not a task number`);
      else if (d === n) errors.push(`task ${n} waits for itself ("After: ${d}")`);
      else if (!deps.has(d)) errors.push(`task ${n} waits for task ${d}, and there is no task ${d} (tasks.md has ${boxes.length})`);
    }
  }
  // A cycle: walk from each task along its After numbers.
  const seen = new Set();
  for (const start of deps.keys()) {
    const stack = [[start, [start]]];
    while (stack.length) {
      const [n, trail] = /** @type {[number, number[]]} */ (stack.pop());
      for (const d of deps.get(n) ?? []) {
        if (d === start && trail.length > 1) {
          const key = [...trail].sort((a, b) => a - b).join(",");
          if (!seen.has(key)) { seen.add(key); errors.push(`tasks ${trail.join(" → ")} → ${start} wait for each other — no order can start them`); }
        } else if (!trail.includes(d) && deps.has(d)) stack.push([d, [...trail, d]]);
      }
    }
  }
  return errors;
}

function firstParagraph(text, heading) {
  const m = String(text).match(new RegExp(`^## ${heading}\\s*\\n+([\\s\\S]*?)(?:\\n\\s*\\n|\\n## |$)`, "m"));
  return m ? m[1].replace(/<!--[\s\S]*?-->/g, "").trim() : "";
}

/**
 * The card for task `ordinal` of a change — or, with no ordinal, the first
 * open one. Null `card` with a reason when there is none to give.
 * @returns {{ card: null, reason: string } | { card: object, reason: null }}
 */
export function taskCard(projectRoot, changeId, ordinal = /** @type {number | null} */ (null)) {
  const changeDir = path.join(projectRoot, ".doctrina", "changes", changeId);
  const tasksPath = path.join(changeDir, "tasks.md");
  if (!isFile(tasksPath)) return { card: null, reason: "the change has no tasks.md" };
  const boxes = taskBoxes(read(tasksPath));
  if (boxes.length === 0) return { card: null, reason: "tasks.md has no task box" };
  let box;
  if (ordinal === null) {
    // The first RELEASED open task (change 0359): one whose After tasks are ticked.
    box = boxes.find((b) => !b.checked && !b.placeholder && waitingOn(boxes, b).length === 0);
    const held = boxes.filter((b) => !b.checked && !b.placeholder && waitingOn(boxes, b).length > 0);
    if (!box && held.length > 0) {
      return { card: null, reason: `no open task is released — ${held.map((b) => `task ${b.ordinal} waits for ${waitingOn(boxes, b).map((n) => `task ${n}`).join(", ")}`).join("; ")} (a cycle? \`doctrina validate\` names it)` };
    }
    // Only scaffold boxes left is not "every task is ticked" (third audit,
    // change 0234): the planner was told to review and close a change
    // whose tasks no one had written.
    if (!box && boxes.some((b) => !b.checked && b.placeholder)) return { card: null, reason: "tasks.md holds only the scaffold's placeholder boxes — write the tasks as cards first" };
    if (!box) return { card: null, reason: "every task is ticked — the change is ready for review and close" };
  } else {
    box = boxes.find((b) => b.ordinal === ordinal);
    if (!box) return { card: null, reason: `no task ${ordinal} (tasks.md has ${boxes.length})` };
    const waits = box.checked ? [] : waitingOn(boxes, box);
    if (waits.length) return { card: null, reason: `task ${ordinal} is not released — it waits for ${waits.map((n) => `task ${n}`).join(", ")} ("After:" on its card); hand those out first` };
  }
  if (box.placeholder) return { card: null, reason: `task ${box.ordinal} is a scaffold placeholder — write the task first` };
  // CRLF on a Windows checkout: the Why is read paragraph by paragraph.
  const proposal = isFile(path.join(changeDir, "proposal.md")) ? read(path.join(changeDir, "proposal.md")).replace(/\r\n/g, "\n") : "";
  const fields = cardFields(box.details);
  // What this change DOES to each spec (change 0231). The slice below is
  // the spec as it stands — the current truth, before apply — so the
  // requirement the executor is there to implement lived only in the delta,
  // and reached the card only if the planner copied it into a line by hand.
  const changes = [];
  for (const cap of deltaCapabilities(changeDir)) {
    const delta = path.join(changeDir, "specs", cap, "delta.md");
    if (!isFile(delta)) continue;
    for (const op of extractOps(read(delta))) {
      if (op.verb === "append-requirement") changes.push({ capability: cap, line: `adds ${/^[aeiou]/.test(op.section) ? "an" : "a"} ${op.section} requirement: ${op.value}` });
      else if (op.verb === "replace-requirement") changes.push({ capability: cap, line: `replaces ${op.section} requirement ${op.n} with: ${op.value}` });
      else if (op.verb === "remove-requirement") changes.push({ capability: cap, line: `removes ${op.section} requirement ${op.n}` });
      else if (op.verb === "append-criterion") changes.push({ capability: cap, line: `adds the criterion: ${op.value}` });
      else if (op.verb === "replace-criterion") changes.push({ capability: cap, line: `replaces criterion ${op.n} with: ${op.value}` });
      else if (op.verb === "remove-criterion") changes.push({ capability: cap, line: `removes criterion ${op.n}` });
    }
  }
  // The task's words AND what the change writes into the spec (second
  // audit, change 0233): a card for "lock the account on the third wrong
  // password" cut the spec's only /login requirement, because the task never
  // said "login" — the delta it implements did. Requirements only: a
  // criterion's "[unverified] … — verified by `…`" matched any spec's
  // placeholder on the boilerplate alone.
  const query = terms([box.text, ...box.details, parseChangeTitle(proposal) ?? "", ...changes.filter((ch) => / requirement[^:]*: /.test(ch.line)).map((ch) => ch.line.slice(ch.line.indexOf(": ") + 2))].join(" "));
  const slices = [];
  for (const cap of deltaCapabilities(changeDir)) {
    const rel = `.doctrina/specs/${cap}/spec.md`;
    const specPath = path.join(projectRoot, rel);
    if (!isFile(specPath)) continue;
    // Nothing in the spec matched the task: the whole spec, as `context`
    // gives it (change 0231). Dropping it left a card with no spec at all.
    const text = read(specPath);
    const slice = sliceSpec(text, query, rel);
    slices.push(slice ? { capability: cap, ...slice } : { capability: cap, text: withoutComments(text) ?? text, kept: null, total: null, whole: true });
  }
  return {
    card: {
      change: changeId,
      title: parseChangeTitle(proposal) ?? changeId,
      delivery: listHeader(proposal, "Delivery") ?? null,
      ordinal: box.ordinal,
      total: boxes.length,
      done: boxes.filter((b) => b.checked).length,
      checked: box.checked,
      text: box.text,
      details: box.details,
      fields,
      why: firstParagraph(proposal, "Why"),
      slices,
      changes,
      story: deliveryStory(projectRoot, listHeader(proposal, "Delivery")),
      decisions: bindingDecisions(projectRoot, deltaCapabilities(changeDir)),
    },
    reason: null,
  };
}

// The story the change serves, when it belongs to a delivery (change 0231):
// its acceptance criteria are what the work is checked against, and they
// live in the workspace, where an executor opened in the repository never
// looks.
const STORY_MAX_CHARS = 1500;
function deliveryStory(projectRoot, deliveryId) {
  if (!deliveryId) return null;
  const found = findWorkspace(projectRoot);
  if (!found) return null;
  const id = resolveDeliveryId(found.dir, deliveryId.trim());
  if (!id || !isFile(deliveryPath(found.dir, id))) return null;
  const story = sectionText(read(deliveryPath(found.dir, id)), "Story");
  if (!story) return null;
  return story.length > STORY_MAX_CHARS ? `${story.slice(0, STORY_MAX_CHARS).replace(/\s+\S*$/, "")} …` : story;
}

// The accepted decisions that bind the capabilities the change touches:
// those whose Scope names one, and the unscoped ones that cite one. A card
// the executor follows without them is how an implementation re-decides
// what an ADR settled.
function bindingDecisions(projectRoot, capabilities) {
  const dir = path.join(projectRoot, ".doctrina", "decisions");
  if (!isDir(dir) || capabilities.length === 0) return { list: [], more: 0 };
  /** @type {Array<{ id: string, title: string, decision: string, rank: number }>} */
  const found = [];
  for (const f of walk(dir).sort()) {
    const m = path.basename(f).match(/^(\d{4})-.*\.md$/);
    if (!m) continue;
    const text = read(f).replace(/\r\n/g, "\n");
    if ((listHeader(text, "Status") ?? "").trim().toLowerCase() !== "accepted") continue;
    const scope = parseAdrScope(text);
    const cites = (/** @type {string} */ cap) => new RegExp(`(^|[^a-z0-9-])${cap.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9-]|$)`, "im").test(text);
    // An unscoped ADR is GLOBAL — it binds every capability, as `decision
    // scope` documents and the context pack loads it (sixth audit, change
    // 0237). The card bound one only when its text named the capability, so
    // a repository-wide rule ("error codes are MAIUSCULAS_SNAKE") never
    // reached the executor, who reads nothing else. Scoped first, then the
    // global ones that name the capability, then the rest.
    const rank = scope.length > 0 ? (capabilities.some((cap) => scope.includes(cap)) ? 0 : -1) : (capabilities.some(cites) ? 1 : 2);
    if (rank < 0) continue;
    const decision = (getSection(text, "Decision") ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").trim();
    found.push({
      id: m[1],
      title: text.match(/^#\s+ADR\s+\d{4}\s*[—-]\s*(.+)$/m)?.[1]?.trim() ?? path.basename(f),
      decision: decision.length > DECISION_EXCERPT ? `${decision.slice(0, DECISION_EXCERPT).replace(/\s+\S*$/, "")} …` : decision,
      rank,
    });
  }
  const sorted = found.sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
  return { list: sorted.slice(0, DECISIONS_ON_CARD), more: Math.max(0, sorted.length - DECISIONS_ON_CARD) };
}

// How many binding decisions a card names, and how much of each it quotes.
const DECISIONS_ON_CARD = 8;
const DECISION_EXCERPT = 240;

/**
 * The card as the lines an executor reads (change 0276): `change card`
 * prints them from inside the repository, and `delivery status --cards`
 * prints every repository's from the workspace root, so the orchestrator
 * sees what each executor does next without a `cd` per repository.
 * @param {any} card the card `taskCard` returns
 * @param {string} projectRoot the repository the card is read from
 * @returns {string[]}
 */
export function cardLines(card, projectRoot) {
  const L = [];
  L.push(`# Task card — ${card.change}, task ${card.ordinal} of ${card.total}` + (card.checked ? " (already ticked)" : ""));
  L.push("");
  L.push(`Change: ${card.title}` + (card.delivery ? ` · delivery ${card.delivery}` : ""));
  L.push(`Repository: ${projectRoot}`);
  L.push("");
  L.push("## Task");
  L.push("");
  L.push(card.text);
  for (const d of card.details) L.push(`- ${d}`);
  // The ids the card names, resolved (change 0387): the spec slice below
  // shows requirements without ids, so "Requirement: cap-R2" named a line
  // the executor could not find.
  const named = resolveIds(projectRoot, card.change, card.details.join("\n"));
  if (named.length > 0) {
    L.push("", "## What the card's ids name", "");
    for (const n of named) L.push(`- ${n.id}: ${n.text}`);
  }
  if (card.why) {
    L.push("", "## Why the change exists", "", card.why);
  }
  if (card.story) {
    L.push("", `## The story (delivery ${card.delivery})`, "", card.story);
  }
  // What the change does to the spec — the requirement the card implements
  // is here, not in the spec as it stands (change 0231).
  if (card.changes.length > 0) {
    L.push("", "## What this change does to the spec", "");
    for (const ch of card.changes) L.push(`- ${ch.capability} ${ch.line}`);
  }
  for (const s of card.slices) {
    L.push("", `## Spec — ${s.capability} as it stands (${s.whole ? "whole: nothing in it matched the task" : "cut to this task"})`, "", s.text.trim());
  }
  if (card.decisions.list.length > 0) {
    L.push("", "## Decisions that bind it", "");
    for (const d of card.decisions.list) {
      L.push(`- ADR ${d.id} — ${d.title} (\`doctrina show ${d.id}\`)`);
      if (d.decision) L.push(`  ${d.decision}`);
    }
    if (card.decisions.more > 0) L.push(`- … and ${card.decisions.more} more accepted global decisions — \`doctrina prime --rules\``);
    L.push("", "Where the story or the task contradicts one of these, stop and report it: the decision stands until the planner supersedes it.");
  }
  // What wins when rules disagree (change 0365, ADR 0045): one line, so the
  // card stays inside its budget.
  // The level and its model (change 0370): a recommendation; the agent
  // still calls the model.
  // The skills whose paths match the card's Files (change 0374), inside
  // the card's budget.
  L.push(...skillSection(projectRoot, cardFiles(card.fields.files), L.join("\n")));
  const level = levelOf(card.fields);
  if (level) {
    const model = modelFor(projectRoot, level);
    L.push("", `Level: ${level}${model ? ` — run it with ${model}` : " (no model named for it in .doctrina/config.json \"levels\")"}.`);
  }
  L.push("", `Precedence, highest first: ${precedenceLine()}. On a conflict between levels the higher wins; a request against an accepted decision, or two rules of one level in conflict, stops: report it.`);
  L.push("", "## When done", "");
  // The tick runs the card's Verify and ticks only on a pass (change 0355):
  // running it first by hand is a second run, not a step.
  const manual = /^manual\b/i.test(card.fields.verify ?? "");
  L.push(card.fields.verify && !manual
    ? `1. Tick the box: \`doctrina change tick ${card.change} ${card.ordinal}\` — it runs the card's check (\`${card.fields.verify}\`) and ticks only when it passes; a failure prints the output and leaves the box open.`
    : card.fields.verify
      ? `1. Check what the card names by hand, then tick: \`doctrina change tick ${card.change} ${card.ordinal}\` — the receipt records it as a declaration, not a run.`
      : `1. Run the project's check: \`doctrina verify\` — it must pass. Then tick: \`doctrina change tick ${card.change} ${card.ordinal}\` (with no Verify line on the card, the tick is your word, and the close says so).`);
  L.push("2. Report back: the files you changed, the commands you ran and what they printed, and the test that proves this task.");
  // Who marks the criterion (change 0331): the card said "do not edit
  // .doctrina/" while the criterion it implements turned [verified] — the
  // executor could not tell whose step that was.
  L.push(`The criterion this task proves is marked [verified] by the planner, citing the test you report: \`doctrina change delta ${card.change} <capability> --cite-criterion "<n>: <test>"\`.`);
  L.push("Stay inside this card: do not open, close or archive a change, and do not edit `.doctrina/` — the planner does.");
  return L;
}

/**
 * The requirement and criterion ids a card's lines name, resolved against
 * the specs as the change leaves them (change 0387).
 * @param {string} projectRoot
 * @param {string} changeId
 * @param {string} text
 * @returns {{ id: string, text: string }[]}
 */
export function resolveIds(projectRoot, changeId, text) {
  const ids = [...new Set([...String(text).matchAll(/\b([a-z][a-z0-9-]*)-([RC])(\d+)\b/g)].map((m) => m[0]))];
  if (ids.length === 0) return [];
  const changeDir = path.join(projectRoot, ".doctrina", "changes", changeId);
  /** @type {Map<string, string>} */
  let projected = new Map();
  try { projected = projectedSpecs(projectRoot, changeDir); } catch { /* the spec as it stands */ }
  const out = [];
  for (const id of ids) {
    const m = id.match(/^([a-z][a-z0-9-]*)-([RC])(\d+)$/);
    if (!m) continue;
    const [, cap, kind, num] = m;
    const added = path.join(changeDir, "specs", cap, "delta.md");
    const specPath = path.join(projectRoot, ".doctrina", "specs", cap, "spec.md");
    let spec = projected.get(cap) ?? (isFile(specPath) ? read(specPath) : null);
    if (spec === null && isFile(added)) {
      const d = read(added);
      const sep = d.indexOf("\n---\n");
      spec = sep < 0 ? null : d.slice(sep + 5);
    }
    if (spec === null) continue;
    const n = Number(num);
    const found = kind === "R"
      ? parseRequirements(spec)[n - 1]?.text.replace(/^-\s+/, "").replace(/\s+/g, " ").trim()
      : parseAcceptanceCriteria(spec).find((r) => r.n === n)?.body;
    out.push({ id, text: found ?? `(no such ${kind === "R" ? "requirement" : "criterion"} in ${cap} — check the id)` });
  }
  return out;
}
