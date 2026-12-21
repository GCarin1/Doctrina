// @ts-check
import path from "node:path";
import { readdirSync, realpathSync } from "node:fs";
import { exists, isDir, isFile, mkdirp, pruneEmptyDirs, read, relPath, remove, walk, write } from "./fs-ops.js";
import { locateTemplatesDir, substitute } from "./templates.js";
import { runningPackageDir } from "./install.js";
import { cliVersion } from "./version.js";
import { CLAUDE_HOOK_MATCHER } from "./secret-guard.js";

// Agent adapters: the thin per-agent files that point at AGENTS.md.
//
// Installing one used to be reachable ONLY through a full `doctrina init`
// run, and `init` refuses to run twice — so `init --force` was the only
// path, and it regenerated AGENTS.md and product.md from blank templates,
// destroying every hand-authored rule and the entire product definition
// with no warning (audit item C1, data loss). This module owns adapters as
// their own concern so adding one can be strictly additive.
//
// Three states, which the old surface could not tell apart:
//   installed      — the adapter's files are present in the project
//   available      — the adapter ships files and none are installed
//   native         — the agent reads AGENTS.md directly and needs no file
//                    (its template dir carries only a README)

export const ADAPTER_STATES = Object.freeze({
  INSTALLED: "installed",
  AVAILABLE: "available",
  NATIVE: "native",
});

// Where a named adapter's templates live. A project-local adapter under
// `.doctrina/templates/adapters/<name>/` wins over the bundled one, so a
// team can ship an adapter for an agent Doctrina does not know about.
export function resolveAdapterDir(projectRoot, name) {
  const local = path.join(projectRoot, ".doctrina", "templates", "adapters", name);
  if (isDir(local) && walk(local).length > 0) return { dir: local, source: "project" };
  const bundledRoot = path.join(locateTemplatesDir(), "adapters");
  const bundled = path.join(bundledRoot, name);
  if (isDir(bundled)) return { dir: bundled, source: "bundled" };
  return null;
}

// Every adapter name known to this project: bundled plus project-local.
export function listAdapterNames(projectRoot) {
  const names = new Set();
  try {
    const bundledRoot = path.join(locateTemplatesDir(), "adapters");
    if (isDir(bundledRoot)) {
      for (const e of readdirSync(bundledRoot)) {
        if (isDir(path.join(bundledRoot, e))) names.add(e);
      }
    }
  } catch { /* unusual install without a templates dir */ }
  const localRoot = path.join(projectRoot, ".doctrina", "templates", "adapters");
  if (isDir(localRoot)) {
    for (const e of readdirSync(localRoot)) {
      if (isDir(path.join(localRoot, e))) names.add(e);
    }
  }
  return [...names].sort();
}

// The files a named adapter would write, as project-relative POSIX paths
// paired with their template source. A README inside the adapter template
// dir documents the adapter and is never materialised.
export function adapterFiles(projectRoot, name) {
  const resolved = resolveAdapterDir(projectRoot, name);
  if (!resolved) return null;
  const out = [];
  for (const templatePath of walk(resolved.dir)) {
    const rel = relPath(resolved.dir, templatePath).replace(/\\/g, "/");
    if (rel === "README.md" || rel.endsWith(".gitkeep")) continue;
    out.push({
      templatePath,
      relativePath: rel.replace(/\.template$/, ""),
    });
  }
  return { source: resolved.source, files: out.sort((a, b) => a.relativePath.localeCompare(b.relativePath)) };
}

// Adapter state plus the files backing it, for `adapter list`.
export function describeAdapter(projectRoot, name) {
  const spec = adapterFiles(projectRoot, name);
  if (!spec) return { name, state: ADAPTER_STATES.AVAILABLE, source: "unknown", files: [], installed: [] };
  if (spec.files.length === 0) {
    // Reads AGENTS.md natively — "no adapter installed" and "no adapter
    // needed" were indistinguishable before this distinction existed.
    return { name, state: ADAPTER_STATES.NATIVE, source: spec.source, files: [], installed: [] };
  }
  const installed = spec.files.filter((f) => isFile(path.join(projectRoot, f.relativePath)));
  return {
    name,
    source: spec.source,
    files: spec.files,
    installed,
    state: installed.length > 0 ? ADAPTER_STATES.INSTALLED : ADAPTER_STATES.AVAILABLE,
  };
}

// The AGENTS.md path an adapter file should point at, relative to its own
// location — a nested command file needs "../../AGENTS.md".
export function agentsMdPathFor(relativePath) {
  const depth = relativePath.split("/").length - 1;
  return depth === 0 ? "AGENTS.md" : "../".repeat(depth) + "AGENTS.md";
}

// Is this adapter file a HUB POINTER — a file whose job is to route the
// agent at AGENTS.md?
//
// Declared by the template itself: a template that uses the
// {{AGENTS_MD_PATH}} token is saying "I point at the hub". Everything else
// is a command shim — a Claude/Cursor slash command like `/doctrina-status`
// whose job is to invoke the CLI, and which reaches the hub through its
// parent CLAUDE.md rather than by naming it.
//
// This distinction is the fix for audit item C2: the pointer check demanded
// the literal string "AGENTS.md" in EVERY adapter file, so a clean
// `init --agent claude` failed `templates check` on four command shims that
// were never pointers, and neither suggested remedy could clear it.
export function isHubPointer(file) {
  return read(file.templatePath).includes("{{AGENTS_MD_PATH}}");
}

// Render one adapter file's body for this project.
export function renderAdapterFile(file, tokens) {
  return substitute(read(file.templatePath), {
    DOCTRINA_RUN: doctrinaRunner(process.cwd()),
    ...tokens,
    AGENTS_MD_PATH: agentsMdPathFor(file.relativePath),
  });
}

// HOOKS RUN THE DOCTRINA THIS PROJECT HAS (change 0269).
//
// The hooks an adapter writes into `.claude/settings.json` and
// `.cursor/hooks.json` called `doctrina` by name. Installed as a project's
// devDependency, or run through `npx`, there is no `doctrina` on the PATH:
// the hook failed, `2>/dev/null || true` hid it, and the agent started every
// session without the primer. The command is chosen from where the CLI that
// writes the hook is installed.

/**
 * How a hook in this project runs Doctrina: `doctrina` for a global install,
 * `npx --no-install doctrina` for the project's own, `npx --yes
 * doctrina-cli@<version>` for one run from npx's cache.
 * @param {string} projectRoot
 * @param {{ pkgDir?: string, version?: string }} [at]
 */
export function doctrinaRunner(projectRoot, { pkgDir = runningPackageDir(), version = cliVersion() } = {}) {
  let root = path.resolve(projectRoot);
  try {
    root = realpathSync.native(root);
  } catch { /* a root that is not there yet is compared as written */ }
  const inside = path.relative(path.join(root, "node_modules"), pkgDir);
  if (inside !== "" && !inside.startsWith("..") && !path.isAbsolute(inside)) return "npx --no-install doctrina";
  if (/[\\/]_npx[\\/]/.test(pkgDir)) return `npx --yes doctrina-cli@${version}`;
  return "doctrina";
}

/**
 * Why the Doctrina hooks of this project would not run here, or null: a
 * bare `doctrina` with none on the PATH, or `npx --no-install doctrina`
 * with no `doctrina` in the project's node_modules/.bin.
 * @param {string} projectRoot
 * @param {(bin: string) => boolean} onPath
 */
export function hookRunnerProblem(projectRoot, onPath) {
  for (const rel of [".claude/settings.json", ".cursor/hooks.json"]) {
    const file = path.join(projectRoot, rel);
    if (!isFile(file)) continue;
    const commands = [...read(file).matchAll(/"command"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]).filter((c) => DOCTRINA_HOOK.test(c));
    for (const command of commands) {
      if (/^npx --no-install doctrina\b/.test(command)) {
        const bin = path.join(projectRoot, "node_modules", ".bin");
        if (!["doctrina", "doctrina.cmd"].some((n) => isFile(path.join(bin, n)))) return `${rel} runs \`npx --no-install doctrina\`, and this project's node_modules has no doctrina — npm install, or reinstall the adapter where doctrina runs`;
      } else if (/^doctrina\b/.test(command) && !onPath("doctrina")) {
        return `${rel} runs \`doctrina\` by name, and no doctrina is on the PATH — the hook does nothing; reinstall the adapter (doctrina adapter --agent <name>) from the doctrina you run, or npm install -g doctrina-cli`;
      }
    }
  }
  return null;
}

// The agent settings that carry the secret guard, by adapter (change 0354).
const GUARD_SETTINGS = /** @type {const} */ ([[".claude/settings.json", "claude"], [".cursor/hooks.json", "cursor"]]);
const GUARD_HOOK = /\bguard\s+hook\b/;
const RUNNER = String.raw`(?:doctrina(?:\.cmd)?|npx (?:--no-install|--yes) doctrina(?:-cli@[^\s'"]+)?)`;
// The guard hook as Doctrina wrote it before change 0398: the bare command.
// An older CLI answers it with exit 2 — "unknown command" — which the agent
// reads as a refusal of every tool call.
const BARE_GUARD = new RegExp(`^(${RUNNER}) guard hook --agent \\w+$`);
// As Doctrina writes it now: a small node program that runs the same command
// and puts that exit to the person. Node, because the agent starts a hook in
// sh, cmd or PowerShell and no operator means the same in the three.
const ANSWERED_GUARD = new RegExp(`^node -e .*spawnSync\\('(${RUNNER}) guard hook --agent \\w+'`);

// The wrapper as change 0398 wrote it answered only an older CLI's exit 2,
// and passed any other failure on: a doctrina missing from the hook's PATH
// exits 127 (1 under cmd), which Copilot reads as an errored hook and denies
// every tool call — `doctrina prime` included (change 0410). The wrapper
// this CLI writes says "did not start" for that case; one without it is
// outdated, and `upgrade --write` replaces it.
const OUTDATED_GUARD = (/** @type {string} */ command) => BARE_GUARD.test(command) || (ANSWERED_GUARD.test(command) && !command.includes("did not start"));

/** How an installed guard hook of ours runs Doctrina, or null for another command. */
const guardRunner = (/** @type {string} */ command) => (BARE_GUARD.exec(command) ?? ANSWERED_GUARD.exec(command))?.[1] ?? null;

/**
 * The installed guard hooks, by settings file: how each runs Doctrina.
 * @param {string} projectRoot
 * @returns {Array<{ rel: string, agent: string, runner: string }>}
 */
export function installedGuards(projectRoot) {
  /** @type {Array<{ rel: string, agent: string, runner: string }>} */
  const out = [];
  for (const [rel, agent] of GUARD_SETTINGS) {
    const file = path.join(projectRoot, rel);
    if (!isFile(file)) continue;
    for (const command of hookCommands(read(file))) {
      const runner = guardRunner(command);
      if (runner && !out.some((o) => o.rel === rel && o.runner === runner)) out.push({ rel, agent, runner });
    }
  }
  return out;
}

const hookCommands = (/** @type {string} */ text) => [...text.matchAll(/"command"\s*:\s*("(?:[^"\\]|\\.)*")/g)].map((m) => {
  try { return String(JSON.parse(m[1])); } catch { return m[1].slice(1, -1); }
});

/**
 * The installed adapters whose settings lack the secret guard, or (claude)
 * install it on fewer tools than this CLI guards: `{ rel, agent, missing }`,
 * where `missing` is "hook", the tool names the matcher leaves out, or
 * "answer" for a hook that an older CLI turns into a block on every tool
 * (change 0398). An
 * adapter is read as installed by a Doctrina primer hook in the same file —
 * a settings file Doctrina never wrote is not this check's business.
 * @param {string} projectRoot
 * @returns {Array<{ rel: string, agent: string, missing: "hook" | "answer" | string[] }>}
 */
export function guardHookGaps(projectRoot) {
  const out = [];
  for (const [rel, agent] of GUARD_SETTINGS) {
    const file = path.join(projectRoot, rel);
    if (!isFile(file)) continue;
    const text = read(file);
    let json;
    try { json = JSON.parse(text); } catch { continue; }
    const commands = hookCommands(text);
    if (!commands.some((cmd) => DOCTRINA_HOOK.test(cmd))) continue;
    if (!commands.some((cmd) => GUARD_HOOK.test(cmd))) { out.push({ rel, agent, missing: /** @type {const} */ ("hook") }); continue; }
    const bare = () => { if (commands.some((cmd) => OUTDATED_GUARD(cmd))) out.push({ rel, agent, missing: /** @type {const} */ ("answer") }); };
    if (agent !== "claude") { bare(); continue; }
    const groups = Array.isArray(json?.hooks?.PreToolUse) ? json.hooks.PreToolUse : [];
    const guarded = groups.filter((g) => Array.isArray(g?.hooks) && g.hooks.some((h) => typeof h?.command === "string" && GUARD_HOOK.test(h.command)));
    const covered = new Set(guarded.flatMap((g) => String(g.matcher ?? "").split("|")));
    const everyTool = guarded.some((g) => !g.matcher || g.matcher === "*");
    const missing = everyTool ? [] : CLAUDE_HOOK_MATCHER.split("|").filter((t) => !covered.has(t));
    if (missing.length) out.push({ rel, agent, missing });
    else bare();
  }
  return out;
}

// The part of a rendered settings file that installs the guard: every array
// and object on the way to a `guard hook` command, with the scalars beside
// them (a matcher, a version); nothing else.
function guardOnly(/** @type {any} */ v) {
  if (Array.isArray(v)) {
    const kept = v.map(guardOnly).filter((x) => x !== null);
    return kept.length ? kept : null;
  }
  if (isPlainObject(v)) {
    if (typeof v.command === "string") return GUARD_HOOK.test(v.command) ? v : null;
    /** @type {Record<string, any>} */
    const out = {};
    let any = false;
    for (const [k, x] of Object.entries(v)) {
      if (isScalar(x)) { out[k] = x; continue; }
      const kept = guardOnly(x);
      if (kept !== null) { out[k] = kept; any = true; }
    }
    return any ? out : null;
  }
  return null;
}

/**
 * The repaired content of one settings file `guardHookGaps` named: the
 * guard's entries merged in, or the guard's matcher widened, and a bare
 * guard command replaced by the one this CLI writes. The rest of the file — the person's own hooks, permissions, a model — is kept.
 * @param {string} projectRoot
 * @param {{ rel: string, agent: string, missing: "hook" | "answer" | string[] }} gap
 * @param {Record<string, string>} tokens
 * @param {string} [root]
 */
export function repairGuardHook(projectRoot, gap, tokens, root = projectRoot) {
  const theirs = JSON.parse(read(path.join(root, gap.rel)));
  const file = adapterFiles(projectRoot, gap.agent)?.files.find((f) => f.relativePath === gap.rel);
  const ours = file ? guardOnly(JSON.parse(renderAdapterFile(file, tokens))) : null;
  if (gap.missing === "hook") return ours ? JSON.stringify(mergeJson(theirs, ours), null, 2) + "\n" : null;
  const command = ours ? hookCommands(JSON.stringify(ours))[0] : undefined;
  const answer = (/** @type {any} */ v) => {
    if (Array.isArray(v)) v.forEach(answer);
    else if (isPlainObject(v)) {
      if (command && typeof v.command === "string" && OUTDATED_GUARD(v.command)) v.command = command;
      Object.values(v).forEach(answer);
    }
  };
  answer(theirs.hooks);
  if (gap.missing === "answer") return JSON.stringify(theirs, null, 2) + "\n";
  for (const g of theirs.hooks.PreToolUse) {
    if (Array.isArray(g?.hooks) && g.hooks.some((h) => typeof h?.command === "string" && GUARD_HOOK.test(h.command))) {
      const have = String(g.matcher ?? "").split("|").filter(Boolean);
      g.matcher = [...have, ...CLAUDE_HOOK_MATCHER.split("|").filter((t) => !have.includes(t))].join("|");
    }
  }
  return JSON.stringify(theirs, null, 2) + "\n";
}

// A hook an earlier Doctrina wrote: the primer or the pulse, run by any of the runners.
const DOCTRINA_HOOK = /(?:^|[\s"/\\])(?:doctrina(?:\.cmd)?|doctrina-cli(?:@\S+)?)\s+prime\s+--(?:hook|pulse)\b/;

/**
 * `theirs` without the Doctrina hooks `ours` does not hold — the ones an
 * earlier version wrote with another command — so reinstalling an adapter
 * replaces them instead of running the primer twice. A group left with no
 * hook goes too. Neither argument is modified.
 */
export function retireDoctrinaHooks(theirs, ours) {
  const keep = new Set();
  const collect = (/** @type {any} */ v) => {
    if (Array.isArray(v)) v.forEach(collect);
    else if (isPlainObject(v)) {
      if (typeof v.command === "string") keep.add(v.command);
      Object.values(v).forEach(collect);
    }
  };
  collect(ours);
  const walk = (/** @type {any} */ v) => {
    if (Array.isArray(v)) {
      return v
        .filter((x) => !(isPlainObject(x) && typeof x.command === "string" && (DOCTRINA_HOOK.test(x.command) || guardRunner(x.command) !== null) && !keep.has(x.command)))
        .map(walk)
        .filter((x) => !(isPlainObject(x) && Array.isArray(x.hooks) && x.hooks.length === 0));
    }
    if (isPlainObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(theirs);
}

export { exists };

// Files an adapter USED to write, and the file that replaced each (change
// 0238). Cursor's documentation no longer describes `.cursor/commands/`;
// Cursor 2.4 converts slash commands to skills (`/migrate-to-skills`), with
// `disable-model-invocation: true` to keep them explicit — which is what
// the cursor adapter writes now, under `.cursor/skills/`.
export const RETIRED_ADAPTER_FILES = Object.freeze({
  cursor: ["context", "next", "status", "why", "work"].map((x) => ({
    retired: `.cursor/commands/doctrina-${x}.md`,
    replacedBy: `.cursor/skills/doctrina-${x}/SKILL.md`,
  })),
});

/**
 * Moving an installed adapter off its retired files: the replacement is
 * written where it is missing; a retired file still exactly as the CLI
 * wrote it is removed; one edited since is kept and named, never deleted.
 * @param {string} projectRoot
 * @param {Record<string, string>} tokens  as `adapter add` renders with
 * @param {string} [root]  where the files live: the shadow folder of a shadowed repository
 */
// The core loop an adapter installs as slash commands or skills.
const CORE_LOOP_FILE = /(^|\/)doctrina-[a-z-]+(\.md|\/SKILL\.md)$/;

export function planAdapterMigration(projectRoot, tokens, root = projectRoot) {
  /** @type {{ writes: Array<{ relativePath: string, content: string }>, removes: string[], kept: string[], added: Array<{ relativePath: string, content: string }>, guard: Array<{ relativePath: string, content: string, missing: "hook" | "answer" | string[] }> }} */
  const plan = { writes: [], removes: [], kept: [], added: [], guard: [] };
  const norm = (/** @type {string} */ s) => s.replace(/\r\n/g, "\n").trim();
  for (const [name, list] of Object.entries(RETIRED_ADAPTER_FILES)) {
    const spec = adapterFiles(projectRoot, name);
    if (!spec) continue;
    for (const { retired, replacedBy } of list) {
      if (!isFile(path.join(root, retired))) continue;
      const file = spec.files.find((f) => f.relativePath === replacedBy);
      if (!file) continue;
      const rendered = renderAdapterFile(file, tokens);
      if (!isFile(path.join(root, replacedBy))) plan.writes.push({ relativePath: replacedBy, content: rendered });
      const body = rendered.replace(/^---\n[\s\S]*?\n---\n+/, "");
      (norm(read(path.join(root, retired))) === norm(body) ? plan.removes : plan.kept).push(retired);
    }
  }
  // A family the adapter installed gains the member a newer CLI ships
  // (change 0256). `/doctrina-onboard` reached only the projects that ran
  // `adapter add` again: the upgrade compared nothing but retired files. An
  // adapter is read as installed by its own core-loop files, so one the
  // project never added is never written. Not in a shadow, where every
  // file is also a link the workspace owns.
  if (root === projectRoot) {
    for (const name of listAdapterNames(projectRoot)) {
      const family = (adapterFiles(projectRoot, name)?.files ?? [])
        .filter((f) => CORE_LOOP_FILE.test(f.relativePath));
      if (!family.some((f) => isFile(path.join(root, f.relativePath)))) continue;
      for (const f of family) {
        if (isFile(path.join(root, f.relativePath)) || plan.writes.some((w) => w.relativePath === f.relativePath)) continue;
        plan.added.push({ relativePath: f.relativePath, content: renderAdapterFile(f, tokens) });
      }
    }
    // An adapter installed before the guard shipped gains its hook, merged
    // into the agent's settings (change 0354).
    for (const gap of guardHookGaps(projectRoot)) {
      const content = repairGuardHook(projectRoot, gap, tokens);
      if (content) plan.guard.push({ relativePath: gap.rel, content, missing: gap.missing });
    }
  }
  return plan;
}

/**
 * Apply a migration plan under `root` — the project, or the shadow folder
 * a shadowed repository's files live in. Returns the removed files with
 * what they held, for the caller that re-links a shadow.
 * @returns {Array<{ rel: string, content: string }>}
 */
export function applyAdapterMigration(root, plan) {
  for (const w of [...plan.writes, ...(plan.added ?? []), ...(plan.guard ?? [])]) {
    mkdirp(path.dirname(path.join(root, w.relativePath)));
    write(path.join(root, w.relativePath), w.content, { force: true });
  }
  const gone = [];
  for (const rel of plan.removes) {
    const at = path.join(root, rel);
    if (!isFile(at)) continue;
    gone.push({ rel, content: read(at) });
    remove(at);
    pruneEmptyDirs(path.dirname(at), root);
  }
  return gone;
}

// ---------------------------------------------------------------------------
// Configuration files an adapter SHARES with the user (change 0211).
//
// A hook lives in the agent's own settings — `.claude/settings.json`,
// `.cursor/hooks.json` — which the project may already own: permissions,
// other hooks, a model choice. Writing the file whole would be the data loss
// `adapter add` exists to avoid, and skipping it because it exists would
// leave the hooks out exactly where an agent is configured. So a `.json`
// adapter file is MERGED: objects recurse, arrays gain the entries they do
// not already hold, and a scalar the user set stays theirs. Removal takes
// back only what the template put in.

/** Whether an adapter file is merged into a shared configuration file. */
export function isMergedConfig(file) {
  return file.relativePath.endsWith(".json");
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** `ours` merged into `theirs`; neither argument is modified. */
export function mergeJson(theirs, ours) {
  if (Array.isArray(theirs) && Array.isArray(ours)) {
    return [...theirs, ...ours.filter((o) => !theirs.some((t) => same(t, o)))];
  }
  if (isPlainObject(theirs) && isPlainObject(ours)) {
    const out = { ...theirs };
    for (const [k, v] of Object.entries(ours)) {
      out[k] = k in theirs ? mergeJson(theirs[k], v) : v;
    }
    return out;
  }
  return theirs;
}

/**
 * `theirs` with everything `ours` contributed taken out, and the containers
 * that leaves empty pruned. A scalar is removed only when it equals ours AND
 * nothing of the user's remains beside it. Returns null when nothing is left.
 */
export function unmergeJson(theirs, ours) {
  if (Array.isArray(theirs) && Array.isArray(ours)) {
    const left = theirs.filter((t) => !ours.some((o) => same(t, o)));
    return left.length > 0 ? left : null;
  }
  if (isPlainObject(theirs) && isPlainObject(ours)) {
    const out = {};
    for (const [k, v] of Object.entries(theirs)) {
      if (!(k in ours) || isScalar(ours[k])) { out[k] = v; continue; }
      const kept = unmergeJson(v, ours[k]);
      if (kept !== null) out[k] = kept;
    }
    // Our scalars (a `"version": 1`) go only when they are all that is left.
    const userKeys = Object.keys(out).filter((k) => !(k in ours && isScalar(ours[k]) && same(out[k], ours[k])));
    return userKeys.length > 0 ? out : null;
  }
  return same(theirs, ours) ? null : theirs;
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isScalar(v) {
  return v === null || typeof v !== "object";
}

/** Whether `theirs` holds at least one array entry `ours` contributes. */
export function holdsAnyOf(theirs, ours) {
  if (Array.isArray(theirs) && Array.isArray(ours)) return ours.some((o) => theirs.some((t) => same(t, o)));
  if (isPlainObject(theirs) && isPlainObject(ours)) {
    return Object.keys(ours).some((k) => k in theirs && holdsAnyOf(theirs[k], ours[k]));
  }
  return false;
}

/** Whether every entry `ours` contributes is present in `theirs`. */
export function containsJson(theirs, ours) {
  return same(mergeJson(theirs, ours), theirs);
}
