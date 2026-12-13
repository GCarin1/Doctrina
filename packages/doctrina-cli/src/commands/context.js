// @ts-check
import path from "node:path";
import process from "node:process";
import { readdirSync } from "node:fs";
import { exists, isDir, isFile, read, relPath, walk } from "../lib/fs-ops.js";
import { listHeader, parseDependsOn, parseAdrScope, adrSummary, knownCapabilities } from "../lib/scan.js";
import { suggest } from "../lib/suggest.js";
import { checklistProgress, getTitle, getSectionParagraph } from "../lib/doc-model.js";
import { parseFrontmatter } from "../lib/doc-model.js";
import { flagBool, flagString, flagGivenWithoutValue, parsePositiveInt } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { loadConfig, DEFAULTS } from "../lib/config.js";
import { GIT_STATE, historyState, changedFiles } from "../lib/git.js";
import { terms as queryTerms, relevance } from "../lib/lexicon.js";
import { notADoctrinaProject, EXIT } from "../lib/exit-codes.js";
import * as idx from "../lib/index-json.js";
import { adrDigest, sliceSpec, withoutComments } from "../lib/context-slice.js";
import { contextRouting, workspaceActions, workspaceFindings, workspaceHandoff, workspaceRootAt, workspaceSnapshot, workspaceStatus } from "../lib/workspace-view.js";
import { judge, measureContext, raiseLimit, readLimits, tightenLimits } from "../lib/context-budget.js";
import { cdThen, qarg } from "../lib/shell.js";

// Materialise the AGENTS.md read order as a command: print the exact
// context pack for a task, in the order an agent should read it. This is
// the context-engineering thesis turned into tooling — selection over
// dumping, ranked by the documented read order.
//
// Context assembly is RETRIEVAL, not a dump (ADR 0022). A pack that grows
// with the project's age rather than with the task at hand stops being a
// context pack and becomes the corpus. Three mechanisms keep it bounded:
//
//   1. SCOPE   — an ADR declaring `- **Scope:** <cap>` joins only the packs
//                for those capabilities. Unscoped means global, which is
//                also the backward-compatible default.
//   2. BUDGET  — a token ceiling always applies (flag > index.json config >
//                DEFAULT_BUDGET). The pack is assembled to FIT it.
//   3. DEGRADE — over budget, ADRs fall back to title + summary before
//                anything is dropped, least-relevant first. A decision
//                reduced to one sentence still carries the decision; an
//                omitted one carries nothing.
//
// `--for "<task>"` makes the ordering query-driven, so what survives the
// budget is what the task is about. `--diff <ref>` scopes the pack to what
// changed since a git ref — the resume-session read.

const TOKEN_DIVISOR = 4;

// The ceiling a pack is assembled to when the project has not set one.
// Override per project with `"context_budget": <n>` in .doctrina/config.json
// (or the legacy `config` block of index.json), or per call with `--budget`.
// The number itself is DEFAULTS.context_budget in lib/config.js — declared
// once, so the reader and this renderer cannot disagree about it.
export const DEFAULT_BUDGET = DEFAULTS.context_budget;

// Tiers, worst-first in the degradation ladder. The CORE is the pack's
// irreducible minimum: the rules, the product truth, the named capability's
// spec, and the change this pack is FOR. It is never degraded and never
// dropped — if it alone exceeds the budget, that is a finding, not
// something to hide.
//
// CHANGE is its own tier since change 0035. Every open change used to sit
// in CORE, so a backlog — trabalho legítimo, planned and parked — was an
// irreducible subtraction from every pack: 21 open changes took this
// repository's own packs from 95% of the ceiling to 230% of it, `context`
// exited 1, and the CI budget gate went red. The size of the queue decided
// whether the read path worked at all, which is the one thing a context
// budget must never be hostage to. Work in flight is still the last thing
// dropped — it is what a resuming agent cannot reconstruct — but it
// degrades like everything else.
// Exported so the ladder's own tests name the tiers instead of repeating
// their numbers: the fixture hard-coded `3` for a decision, so inserting
// CHANGE at 2 silently reclassified every ADR in it as a dependency and
// the ladder tests failed for a reason that had nothing to do with the
// ladder.
export const TIER = { CORE: 0, SPEC: 1, CHANGE: 2, DEPENDENCY: 3, DECISION: 4 };

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json", "concat", "full", "check", "write"], string: ["budget", "diff", "for", "raise", "reason"] };

export async function run(positional, cmdFlags) {
  if (flagBool(cmdFlags, "check", false)) return contextCheck(cmdFlags);
  const capability = positional[0] ?? null;
  const concat = flagBool(cmdFlags, "concat", false);
  // --full: the whole text of everything, as before change 0216 — AGENTS.md
  // repeated, every spec and ADR whole. The lean pack is the default.
  const full = flagBool(cmdFlags, "full", false);
  const budgetRaw = flagString(cmdFlags, "budget");
  const diffRef = flagString(cmdFlags, "diff");
  const query = flagString(cmdFlags, "for");
  const projectRoot = process.cwd();
  // At a workspace root there is no one spec tree to read: the pack is per
  // repository. Name which repositories the task is about, and the command
  // that reads each one's pack (change 0230).
  const wsRoot = workspaceRootAt(projectRoot);
  if (wsRoot) {
    const ranked = contextRouting(workspaceSnapshot(wsRoot), query ?? capability ?? "");
    console.log(c.bold("The context pack is read inside a repository.") + c.gray(query ? ` Projects for "${query}":` : " Projects:"));
    for (const r of ranked) {
      const mark = r.state === "ready" ? "" : c.yellow(` (${r.state})`);
      console.log(`  ${r.name.padEnd(16)} ${query ? c.gray(`${r.score} shared term${r.score === 1 ? "" : "s"}${r.shared.length ? ` (${r.shared.slice(0, 5).join(", ")})` : ""}`) : ""}${mark}`);
      console.log(`    ${c.cyan(cdThen(r.path, `doctrina context ${capability ?? "<capability>"}${query ? ` --for ${qarg(query)}` : ""} --concat`))}`);
    }
    if (ranked.length === 0) console.log(c.gray("  none registered — `doctrina workspace add <path>`"));
    return 0;
  }
  if (!exists(path.join(projectRoot, ".doctrina"))) {
    throw notADoctrinaProject();
  }

  if (capability && !/^[a-z][a-z0-9-]*$/.test(capability)) {
    console.error(c.red("error:") + ` invalid capability "${capability}" (lowercase letters, digits, hyphens)`);
    return EXIT.USAGE;
  }

  // A named capability with no spec on disk is a mistyped invocation, not a
  // pack to assemble. It used to print the whole pack, headed "capability:
  // <typo>", with the warning about the missing spec buried under it and
  // exit 0 — so the agent read a GLOBAL pack believing it was scoped, and
  // nothing in the exit code said otherwise. Same defect as `coverage --only`
  // naming a capability that no longer exists (change 0090): a filter that
  // matches nothing must refuse, wherever it appears.
  if (capability) {
    // A capability the tree has never heard of — no spec, and no open change
    // staging one. A change that CREATES a capability is the reason the
    // second half of that test exists: its delta folder names the capability
    // before any spec does, and `context <newcap>` is exactly the read an
    // agent needs while writing it.
    const known = capabilitiesInPlay(projectRoot);
    if (!known.includes(capability)) {
      console.error(c.red("error:") + ` no spec for capability "${capability}"`);
      const guess = suggest(capability, known);
      if (guess) console.error(c.gray("hint: ") + `did you mean "${guess}"?`);
      if (known.length > 0) console.error(c.gray("known: ") + known.sort().join(", "));
      console.error(c.gray("hint: ") + `create it with \`doctrina spec new ${capability}\`, or run \`doctrina context\` unscoped`);
      return EXIT.USAGE;
    }
  }

  // A value-taking flag written without a value is a usage error, not a
  // silent fall-back to the default — `--budget -100` reaches here as
  // "budget given, value unreadable", and quietly using the default would
  // hide the typo behind a pack that looks fine.
  for (const name of ["budget", "diff", "for"]) {
    if (flagGivenWithoutValue(cmdFlags, name)) {
      console.error(c.red("error:") + ` --${name} needs a value`);
      return 2;
    }
  }

  const budget = resolveBudget(projectRoot, budgetRaw);
  if (budget === null) {
    console.error(c.red("error:") + ` --budget expects a positive token count, got "${budgetRaw}"`);
    return 2;
  }

  const terms = queryTerms(query);
  if (query !== undefined && terms.length === 0) {
    console.error(c.red("error:") + " --for needs at least one word to retrieve on");
    return 2;
  }

  // --diff <ref>: restrict the stable artifacts to those changed since the
  // ref (a resuming session already carries the rest); open changes are
  // always in — they ARE the work being resumed.
  let changed = null;
  if (diffRef !== undefined) {
    changed = changedPaths(projectRoot, diffRef);
    if (changed === null) return 1; // changedPaths printed the error
  }
  // git emits POSIX paths; relPath emits native separators on Windows.
  const wanted = (rel) => changed === null || changed.has(rel.replaceAll("\\", "/"));

  const pack = [];
  const pushFile = (rel, note, extra = {}) => {
    const full = path.join(projectRoot, rel);
    if (!isFile(full)) return null;
    const text = read(full);
    const item = {
      rel,
      lines: text.split(/\r?\n/).length,
      tokens: estimateTokens(text),
      fullTokens: estimateTokens(text),
      note,
      tier: TIER.CORE,
      rank: [],
      degraded: false,
      /** @type {string | null} */ slice: null,
      /** @type {string | null} */ digest: null,
      ...extra,
    };
    pack.push(item);
    return item;
  };

  // 1-2. Root rules and product truth — always first. Displayed paths are
  // POSIX strings (path.join would emit backslashes on Windows).
  // AGENTS.md is not repeated by default (change 0216): every agent this
  // pack is for loads it already — natively, or through its adapter — and
  // it cost ~2.5k tokens per pack to say it twice.
  if (wanted("AGENTS.md") && full) pushFile("AGENTS.md", "root rules");
  if (wanted(".doctrina/product.md")) pushFile(".doctrina/product.md", "product truth");

  // 3. The capability spec(s) — the current truth. With a named capability,
  //    just that one. Without one, EVERY active spec: the default orientation
  //    read previously jumped from product.md straight to the ADRs, leaving
  //    the single source of truth out of the pack entirely. Specs come before
  //    open changes and ADRs, matching the documented read order.
  //
  //    With --for and no named capability, the specs are RANKED by the query
  //    and become degradable: retrieval is what decides which truths this
  //    task needs, and the budget is what enforces the decision.
  const specsRoot = path.join(projectRoot, ".doctrina", "specs");
  const dependencies = new Set();
  if (capability) {
    const specRel = `.doctrina/specs/${capability}/spec.md`;
    if (isFile(path.join(projectRoot, specRel))) {
      pushFile(specRel, `spec: ${capability}`);
      // Pull the declared dependencies into the pack (the machine-readable
      // **Depends on:** header): a task on `risk-map` that builds on
      // `reporting` needs both truths in one read. One level deep,
      // deterministic, no cycles (each spec is pushed at most once).
      for (const dep of parseDependsOn(read(path.join(projectRoot, specRel)))) {
        if (dep === capability) continue;
        const depRel = `.doctrina/specs/${dep}/spec.md`;
        if (isFile(path.join(projectRoot, depRel))) {
          dependencies.add(dep);
          pushFile(depRel, `dependency of ${capability}`, { tier: TIER.DEPENDENCY });
        }
      }
    }
  } else if (isDir(specsRoot)) {
    // No capability named: this is the orientation read, and it cannot
    // hold every spec in full on a project of any size. Specs are
    // SUMMARISABLE here — title + purpose — so the pack degrades into a
    // map of what the capabilities are and what each is for. Naming one
    // is how you ask for its truth in full. That is the whole thesis:
    // without a task there is nothing to retrieve ON, so the honest
    // answer is an index, not a dump.
    const specItems = [];
    for (const cap of readdirSync(specsRoot).sort()) {
      const specRel = `.doctrina/specs/${cap}/spec.md`;
      const full = path.join(projectRoot, specRel);
      if (!wanted(specRel) || !isFile(full)) continue;
      const text = read(full);
      const item = pushFile(specRel, `spec: ${cap}`, {
        tier: TIER.SPEC,
        rank: relevance(text, terms, `${cap} ${getTitle(text) ?? ""}`),
        title: getTitle(text) ?? cap,
        summary: sectionSummary(text, "Purpose"),
      });
      if (item) specItems.push(item);
    }

    // `--for` IS naming a capability, indirectly — so the spec the query
    // unambiguously points at joins the CORE, exactly as a named one does.
    // Without this the ladder treats it as one summarisable spec among
    // eight, and on a tree where a single spec is half the budget the
    // answer to "what is this task about?" is the one thing that gets
    // summarised away. Same unambiguous-leader rule the change focus uses:
    // a tie means the query did not pick anything.
    if (terms.length > 0 && specItems.length > 0) {
      const ranked = [...specItems].sort((a, b) => compareRank(b.rank, a.rank) || (a.rel < b.rel ? -1 : 1));
      const leader = ranked[0];
      if (leader.rank[1] > 0 && (ranked.length === 1 || compareRank(leader.rank, ranked[1].rank) > 0)) {
        leader.tier = TIER.CORE;
        leader.note = `${leader.note} (the task's capability)`;
      }
    }
  }

  // A spec read for a task — the task's own, and the ones it depends on — is
  // cut to what the task is about (change
  // 0216): headers, Purpose, and the requirements and criteria the query
  // matches, the rest named by count. No query, or nothing matched: whole.
  if (!full && terms.length > 0) {
    for (const item of pack) {
      if ((item.tier !== TIER.CORE && item.tier !== TIER.DEPENDENCY) || !item.rel.startsWith(".doctrina/specs/")) continue;
      const sliced = sliceSpec(read(path.join(projectRoot, item.rel)), terms, item.rel);
      if (!sliced) continue;
      item.slice = sliced.text;
      item.tokens = estimateTokens(sliced.text);
      item.note = `${item.note} — sliced: ${sliced.kept} of ${sliced.total} items match`;
    }
  }

  // 4. Open changes (their proposal, tasks, and deltas) — never
  //    diff-filtered: work in flight is the one thing a resuming agent
  //    cannot reconstruct from anywhere else, so it is always present.
  //
  //    But present is not the same as WHOLE (change 0035). One change is
  //    the one this pack is for; the rest are a queue, and a queue belongs
  //    in a pack as a list of what is open, not as every word of it. The
  //    focus change stays in CORE; the others degrade to a line each.
  const changesDir = path.join(projectRoot, ".doctrina", "changes");
  if (isDir(changesDir)) {
    const open = [];
    for (const id of readdirSync(changesDir).sort()) {
      if (id === "archive" || id.startsWith(".")) continue;
      const changeDir = path.join(changesDir, id);
      if (!isDir(changeDir)) continue;
      const files = walk(changeDir).filter((f) => f.endsWith(".md"));
      if (files.length === 0) continue;
      // Does this change carry a delta for the named capability? Read from
      // the delta's own folder, the same place `close` reads its touched
      // set from.
      const touches = capability !== null && files.some((f) =>
        relPath(projectRoot, f).replaceAll("\\", "/").includes(`/specs/${capability}/`));
      const body = files.map((f) => read(f)).join("\n");
      // Best-first: the capability it touches outranks a query match,
      // which outranks the id — so a tie goes to the newest change.
      open.push({ id, files, rank: [touches ? 1 : 0, ...relevance(body, terms, id)] });
    }

    // EXACTLY ONE change is in focus, and only when the signals pick it
    // UNAMBIGUOUSLY. Two rules, both learned the hard way here:
    //
    //   Being *about* the named capability is not focus. Nine of this
    //   repository's own changes carry a `gates` delta; exempting all nine
    //   from degradation put the pack straight back over the ceiling.
    //
    //   A tie is not a winner. `context cli` matches five changes equally,
    //   and picking the lowest-numbered one gave a whole change CORE
    //   standing for no reason a reader could see — the pack silently
    //   decided what you were working on. When nothing distinguishes the
    //   candidates there is no focus, and the queue is the honest answer;
    //   `--for "<task>"` is how you say which one you mean.
    //
    // Everything else is a ranked queue the ladder shortens worst-first,
    // so the runners-up still survive whole whenever there is room.
    const ranked = [...open].sort((a, b) => compareRank(b.rank, a.rank) || (a.id < b.id ? -1 : 1));
    const leader = ranked[0];
    const unambiguous = leader
      && leader.rank.some((n) => n > 0)
      && (ranked.length === 1 || compareRank(leader.rank, ranked[1].rank) > 0);
    const focusId = unambiguous ? leader.id : null;

    for (const ch of open) {
      if (ch.id === focusId) {
        // The change being worked on: every file, whole, in CORE.
        for (const f of ch.files) {
          const item = pushFile(relPath(projectRoot, f), `open change: ${ch.id}`);
          // Read, not written: the templates' authoring comments stay out
          // unless --full (change 0228).
          const bare = item && !full ? withoutComments(read(f)) : null;
          // An ADDED delta is a whole spec (change 0327): a split that moved
          // forty requirements put all of them in every pack of the source
          // capability. Read for a task, it is cut like a spec.
          const added = item && !full && terms.length > 0 && /^\*\*Operation:\*\*\s*ADDED\b/m.test(read(f))
            ? sliceSpec(bare ?? read(f), terms, relPath(projectRoot, f)) : null;
          if (item && added) {
            item.slice = added.text;
            item.tokens = estimateTokens(added.text);
            item.note = `${item.note} — sliced: ${added.kept} of ${added.total} items match`;
          } else if (item && bare !== null) {
            item.slice = bare;
            item.tokens = estimateTokens(bare);
            item.note = `${item.note} — comments left out`;
          }
        }
        continue;
      }
      // A PARKED change is ONE entry in a queue, not three documents. It
      // used to contribute its proposal, its tasks and every delta
      // separately — 21 parked changes meant 63 pack entries, and even
      // summarised they crowded out every ADR. What a reader needs from
      // work they are not doing is that it exists, what it is about, and
      // how far along it is; its proposal anchors that, and the summary
      // carries the rest.
      const anchor = ch.files.find((f) => path.basename(f) === "proposal.md") ?? ch.files[0];
      const rel = relPath(projectRoot, anchor);
      const parked = pushFile(rel, `open change: ${ch.id} (parked)`, {
        tier: TIER.CHANGE,
        rank: ch.rank,
        title: ch.id,
        summary: parkedSummary(projectRoot, ch),
      });
      // Read without its authoring comments, as the change in focus is
      // (change 0327): within budget a parked proposal printed whole, and
      // the template's comments were most of it.
      const bareParked = parked && !full ? withoutComments(read(anchor)) : null;
      if (parked && bareParked !== null) {
        parked.slice = bareParked;
        parked.tokens = estimateTokens(bareParked);
      }
    }
  }

  // 5. Accepted ADRs — superseded and withdrawn stay out of the pack, and
  //    a SCOPED ADR joins only the packs of the capabilities it governs.
  //    Without scoping, every accepted decision loads into every pack
  //    forever: ADRs are immutable and never retire, so the pack grows
  //    with the project's age and nothing ever decays out of it.
  const adrDir = path.join(projectRoot, ".doctrina", "decisions");
  for (const f of walk(adrDir)) {
    if (!f.endsWith(".md")) continue;
    const rel = relPath(projectRoot, f);
    if (!wanted(rel)) continue;
    const text = read(f);
    if ((listHeader(text, "Status") ?? "").toLowerCase() !== "accepted") continue;

    const scope = parseAdrScope(text);
    // An unscoped ADR is global by definition — it belongs in every pack.
    // That is what makes scoping opt-in and backward compatible.
    const global = scope.length === 0;
    // NAMED beats INHERITED beats global (change 0075). Both used to collapse
    // to the same 1, so `Scope:` decided candidacy and then said nothing about
    // order — and with no `--for` query every relevance term is 0, leaving the
    // ADR NUMBER as the only tie-break. Worst-first then dropped the oldest
    // decisions, which is how `authoring` lost ADR 0005 (the playbooks for
    // `intake` and `work`) and ADR 0007 (the `ops` verbs it applies) out of its
    // own pack while keeping ADRs that merely reached it through `cli`.
    const named = capability !== null && scope.includes(capability);
    const inherited = capability !== null && scope.some((s) => dependencies.has(s));
    const governs = named || inherited;
    if (capability !== null && !global && !governs) continue;

    const id = path.basename(f).match(/^(\d{4})-/)?.[1] ?? "0000";
    const title = getTitle(text) ?? path.basename(f, ".md");
    const adrItem = pushFile(rel, global ? "accepted ADR" : `accepted ADR (${scope.join(", ")})`, {
      tier: TIER.DECISION,
      // Best-first, deterministic: an ADR that NAMES this capability outranks
      // an unscoped one — which is DECLARED to belong in every pack — which in
      // turn outranks one that merely inherits through a dependency. Putting
      // global below inherited broke the guarantee that "unscoped means
      // global", and a test caught it. Then query relevance; then the number,
      // so between equals the newer decision survives the longer.
      rank: [named ? 3 : global ? 2 : 1, ...relevance(text, terms, title), Number.parseInt(id, 10)],
      adrId: id,
      title,
      summary: adrSummary(text),
    });
    // A decision as a digest by default (change 0216): its title and the
    // opening of its Decision — what tells a reader whether it binds the
    // task. Sixteen whole ADRs were ~22k tokens of the `gates` pack.
    if (adrItem && !full) {
      adrItem.digest = adrDigest(text, title, id);
      adrItem.tokens = estimateTokens(adrItem.digest);
    }
  }

  // 6. Skills are on-demand: list name + description + trigger, never the
  //    body. The `when:` line is what lets an agent fire the right skill
  //    without loading any of them.
  //    RANKED by the query (change 0029). Alphabetical order is the wrong
  //    order for a list whose whole job is "fire the right one": on a
  //    diagnostic task the agent would read four specs and still not learn
  //    that CI injects an empty string, because the skill that says so sat
  //    at the bottom under `z`. The TRIGGER is what a task matches against,
  //    so it is weighted above the description — that is what `when:` is
  //    for. A skill with no query to rank on keeps alphabetical order.
  const onDemand = [];
  const skillsDir = path.join(projectRoot, ".doctrina", "skills");
  for (const f of walk(skillsDir)) {
    if (!f.endsWith(".md")) continue;
    const text = read(f);
    const name = parseFrontmatter(text, "name") ?? path.basename(f, ".md");
    const description = parseFrontmatter(text, "description") ?? "<missing description>";
    const when = parseFrontmatter(text, "when") ?? null;
    onDemand.push({
      rel: relPath(projectRoot, f),
      name,
      description,
      when,
      // The trigger is the emphasis field, so a term matching `when:`
      // outranks the same term buried in the body.
      rank: relevance(`${when ?? ""} ${description} ${name}`, terms, `${when ?? ""} ${name}`),
    });
  }
  if (terms.length > 0) {
    onDemand.sort((a, b) => compareRank(b.rank, a.rank) || a.name.localeCompare(b.name));
  }
  const skillsMatched = onDemand.filter((s) => s.rank[1] > 0).length;

  // Fit the pack to the budget. This mutates items in place (degrading) and
  // returns what it had to give up, so the report can name it.
  const fit = fitToBudget(pack, budget, capability);
  const kept = pack.filter((item) => !item.dropped);
  const totalTokens = kept.reduce((sum, item) => sum + item.tokens, 0);
  const totalLines = kept.reduce((sum, item) => sum + item.lines, 0);

  if (concat) {
    for (const item of kept) {
      console.log(`===== ${item.rel} (${item.note}) =====`);
      console.log("");
      console.log(item.degraded ? degradedBody(item)
        : item.slice ?? item.digest ?? read(path.join(projectRoot, item.rel)).trimEnd());
      console.log("");
    }
    // Keep the pack pipeable: the budget verdict goes to stderr.
    reportBudget(totalTokens, budget, fit, (msg) => console.error(msg));
  } else {
    const scope = diffRef !== undefined ? c.gray(` (diff vs ${diffRef})`) : "";
    const forNote = terms.length > 0 ? c.gray(` (for: ${terms.join(" ")})`) : "";
    console.log(c.bold("Context pack") + (capability ? c.gray(` (capability: ${capability})`) : "") + forNote + scope + c.gray(" — read in this order:"));
    console.log("");
    kept.forEach((item, i) => {
      const mark = item.degraded ? c.yellow(" summary") : item.slice ? c.yellow("  sliced") : item.digest ? c.yellow("  digest") : "        ";
      console.log(`${String(i + 1).padStart(2)}. ${c.cyan(item.rel.padEnd(56))} ${String(item.lines).padStart(4)} lines ${c.gray(`~${String(item.tokens).padStart(5)} tok`)}${mark}  ${c.gray(item.note)}`);
    });
    console.log("");
    console.log(c.gray(`${kept.length} files, ${totalLines} lines, ~${totalTokens} tokens total (chars/4) · archive excluded by design`));
    reportBudget(totalTokens, budget, fit, (msg) => console.log(msg));
    if (onDemand.length > 0) {
      console.log("");
      const heading = skillsMatched > 0
        ? c.bold("On-demand skills") + c.gray(` — ${skillsMatched} match this task; READ THESE FIRST:`)
        : c.bold("On-demand skills") + c.gray(" (load the body only when the trigger fires):");
      console.log(heading);
      for (const s of onDemand) {
        // A skill whose trigger the task actually matches is marked, so the
        // list stops being a uniform inventory the reader has to scan.
        const hit = s.rank[1] > 0 ? c.green("→ ") : "  ";
        console.log(` ${hit}${c.cyan(s.name.padEnd(26))} ${s.description}`);
        if (s.when) console.log(`   ${" ".repeat(26)} ${c.gray(`when: ${s.when}`)}`);
      }
      if (skillsMatched > 0) {
        console.log("");
        console.log(c.gray("   A matching skill is procedural memory for THIS task — read it before the specs above."));
      }
    }
  }

  // The pack fits, or the command says so. It never silently exceeds.
  return fit.overflowed ? 1 : 0;
}

// Every capability this tree knows about: one with a spec on disk, plus one
// an open change is staging a delta for. Naming anything else is a typo, and
// a pack assembled for a typo is a GLOBAL pack wearing a scoped heading.
function capabilitiesInPlay(projectRoot) {
  const caps = new Set(knownCapabilities(projectRoot));
  const changesDir = path.join(projectRoot, ".doctrina", "changes");
  if (isDir(changesDir)) {
    for (const id of readdirSync(changesDir)) {
      if (id === "archive" || id.startsWith(".")) continue;
      const specsDir = path.join(changesDir, id, "specs");
      if (!isDir(specsDir)) continue;
      for (const cap of readdirSync(specsDir)) {
        if (isFile(path.join(specsDir, cap, "delta.md"))) caps.add(cap);
      }
    }
  }
  return [...caps];
}

// Line endings are not content: a Windows checkout stores every line with a
// CR, which added ~2% to the same pack, so the budget gate — run on every OS
// in CI — could pass on Linux and fail on Windows for the same tree.
function estimateTokens(text) {
  return Math.round(text.replace(/\r\n/g, "\n").length / TOKEN_DIVISOR);
}

// Flag beats project config beats the built-in default. Returns null for a
// malformed --budget so the caller can report a usage error.
function resolveBudget(projectRoot, budgetRaw) {
  if (budgetRaw !== undefined) {
    return parsePositiveInt(budgetRaw);
  }
  // One configuration reader (lib/config.js, change 0047): `.doctrina/
  // config.json` is the declared home and index.json's `config` block is
  // still read as the legacy one. A malformed file is `validate`'s problem,
  // not a reason to refuse to assemble a pack, so the reader reports rather
  // than throws.
  return loadConfig(projectRoot).context_budget;
}

// What an artifact reduces to when the budget cannot hold its body: the
// title, the gist in a sentence or two, and the path to read when that is
// not enough. A decision in one sentence still carries the decision; an
// omitted one carries nothing.
function degradedBody(item) {
  const lines = [`# ${item.title ?? item.rel}`, ""];
  if (item.summary) lines.push(item.summary, "");
  lines.push(`(summarised to fit the context budget — full text: ${item.rel})`);
  return lines.join("\n");
}

// A parked change as ONE queue line: status, what it is about, how far
// along, and which specs it will move. Deliberately terse — twenty of
// these share the pack with the ADRs, and a paragraph each is what pushed
// the decisions out of it. The reader who wants more names the change.
function parkedSummary(projectRoot, ch) {
  let status = "proposed";
  let why = null;
  let done = 0;
  let total = 0;
  const caps = new Set();

  for (const f of ch.files) {
    const base = path.basename(f);
    if (base === "proposal.md") {
      const text = read(f);
      status = listHeader(text, "Status") ?? status;
      why = sectionSummary(text, "Why", 130);
    } else if (base === "tasks.md") {
      // One counter, shared with every other surface (change 0067).
      const progress = checklistProgress(read(f));
      total += progress.total;
      done += progress.done;
    } else if (base === "delta.md") {
      const cap = relPath(projectRoot, f).replaceAll("\\", "/").match(/\/specs\/([^/]+)\/delta\.md$/);
      if (cap) caps.add(cap[1]);
    }
  }

  const parts = [`[${status}]`];
  if (why) parts.push(why);
  if (total > 0) parts.push(`${done}/${total} tasks`);
  if (caps.size > 0) parts.push(`specs: ${[...caps].sort().join(", ")}`);
  return parts.join(" · ");
}

// What one file of an open change reduces to: enough to know it exists,
// what it is about, and how far along it is — which is what a queue owes a
// reader. Never null, so a change file can always degrade; an item with no
// summary is refused by the ladder and would sit at full size forever.
export function changeSummary(rel, text) {
  const base = path.basename(rel.replaceAll("\\", "/"));

  if (base === "proposal.md") {
    const status = listHeader(text, "Status") ?? "proposed";
    const why = sectionSummary(text, "Why", 240);
    return why ? `[${status}] ${why}` : `[${status}] no rationale written yet.`;
  }

  if (base === "tasks.md") {
    const progress = checklistProgress(text);
    const { total, done } = progress;
    const open = progress.open.filter((t) => t !== "");
    if (total === 0) return "no checklist.";
    const head = `${done}/${total} tasks checked.`;
    return open.length === 0 ? head : `${head} Next: ${open.slice(0, 2).join("; ")}`;
  }

  if (base === "delta.md") {
    const op = listHeader(text, "Operation") ?? "?";
    const target = listHeader(text, "Target spec on apply") ?? "?";
    return `${op} → ${target}`;
  }

  // design.md and anything else a change carries.
  return sectionSummary(text, "Purpose", 240) ?? `${base} in this change.`;
}

// The opening paragraph of a named section, flattened to one line. This is
// a spec's Purpose: enough to know whether this capability is the one the
// task is about, which is all an orientation read owes you.
function sectionSummary(text, section, cap = 400) {
  const body = getSectionParagraph(text, section);
  if (!body) return null;
  return body.length > cap ? body.slice(0, cap - 3).trimEnd() + "..." : body;
}

// Assemble the pack down to the budget. Deterministic and tested: ADRs
// degrade to title + summary before anything is dropped, dropped before any
// spec is, and the core is never touched. Best-first throughout — the
// least relevant artifact is always the next one to give something up.
export function fitToBudget(pack, budget, capability = null) {
  const summarised = [];
  const dropped = [];
  const total = () => pack.reduce((sum, i) => sum + (i.dropped ? 0 : i.tokens), 0);

  // Worst-first within a tier: lowest relevance goes first, path breaking
  // ties so two runs over the same tree always give the same pack.
  const worstFirst = (tier) => pack
    .filter((i) => i.tier === tier && !i.dropped)
    .sort((a, b) => compareRank(a.rank ?? [], b.rank ?? []) || (a.rel < b.rel ? -1 : 1));

  const degrade = (item) => {
    if (item.degraded || !item.summary) return;
    const body = degradedBody(item);
    item.degraded = true;
    item.tokens = estimateTokens(body);
    item.lines = body.split("\n").length;
    summarised.push(item);
  };
  const drop = (item) => {
    item.dropped = true;
    dropped.push(item);
  };

  // The ladder, rung by rung. EVERY degradation precedes ANY drop: a
  // decision reduced to one sentence still carries the decision, so
  // summarising the whole corpus costs less than deleting any of it. The
  // first ordering here dropped all twenty ADRs to keep seven specs whole,
  // then had to summarise the specs anyway — the worst of both.
  /** @type {Array<[number, (item: PackItem) => void]>} */
  const ladder = [
    [TIER.DECISION, degrade],   // 1. every decision to title + summary
    [TIER.CHANGE, degrade],     // 2. every parked change to status + why + progress
    [TIER.SPEC, degrade],       // 3. every unnamed capability to title + purpose
    [TIER.DECISION, drop],      // 4. only now, let decisions go
    [TIER.DEPENDENCY, drop],    // 5. then dependency specs (never the named one)
    [TIER.CHANGE, drop],        // 6. last: a parked change, already one line
  ];
  for (const [tier, apply] of ladder) {
    for (const item of worstFirst(tier)) {
      if (total() <= budget) break;
      apply(item);
    }
  }

  return { summarised, dropped, overflowed: total() > budget, budget, used: total(), capability };
}

function reportBudget(totalTokens, budget, fit, log) {
  const pct = Math.round((totalTokens / budget) * 100);
  if (fit.overflowed) {
    log(c.red("over budget") + ` ~${totalTokens} tokens > ${budget}, and nothing further can be given up`);
    log(c.gray("The pack's core — root rules, product truth, the capability spec, open changes —"));
    log(c.gray("exceeds the budget on its own. Split an oversized spec, close a stale change, or"));
    log(c.gray("raise the ceiling: ") + c.cyan(`doctrina context --budget ${Math.ceil(totalTokens / 1000) * 1000}`));
    return;
  }
  if (fit.summarised.length === 0 && fit.dropped.length === 0) {
    log(c.green("within budget") + c.gray(` ~${totalTokens} of ${budget} tokens (${pct}%)`));
    return;
  }
  log(c.green("within budget") + c.gray(` ~${totalTokens} of ${budget} tokens (${pct}%) after assembly:`));
  const adrs = fit.summarised.filter((i) => i.adrId);
  const changes = fit.summarised.filter((i) => i.tier === TIER.CHANGE);
  const specs = fit.summarised.filter((i) => !i.adrId && i.tier !== TIER.CHANGE);
  if (adrs.length > 0) {
    log(c.gray(`  ${adrs.length} ADR${adrs.length === 1 ? "" : "s"} reduced to title + summary (least relevant first)`));
  }
  if (specs.length > 0) {
    log(c.gray(`  ${specs.length} spec${specs.length === 1 ? "" : "s"} reduced to title + purpose — name one to read it in full`));
  }
  // Parked changes are their own line: reporting them as "specs" is how a
  // pack that had summarised twenty queue entries claimed to have
  // summarised twenty capabilities.
  if (changes.length > 0) {
    log(c.gray(`  ${changes.length} parked change${changes.length === 1 ? "" : "s"} reduced to a queue line — name one to read it in full`));
  }
  if (fit.dropped.length > 0) {
    log(c.gray(`  ${fit.dropped.length} omitted: `) + fit.dropped.map((i) => i.adrId ?? path.basename(path.dirname(i.rel))).join(", "));
  }
  // Only worth saying where scoping can act: an unnamed pack carries every
  // ADR by definition, so there is nothing for a scope to exclude.
  if (fit.capability && adrs.length > 0) {
    log(c.gray("  scope an ADR to shrink this permanently: ") + c.cyan("doctrina decision scope --write"));
  }
}

// Query terms and relevance both come from the SHARED lexicon (change 0040):
// `work` ranked the same prompt against the same specs with a different stop
// list, and the work playbook tells the agent to run `context` right after.
// One vocabulary, so the two cannot disagree about what a prompt is about.
export { terms as queryTerms, relevance } from "../lib/lexicon.js";

// Ascending comparison of two rank tuples, shorter-is-smaller on a prefix.
// Ties are broken by the caller (on path), so two runs over the same tree
// always produce the same pack — the determinism the ladder promises.
export function compareRank(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

// Repo-relative POSIX paths changed since <ref> (worktree vs ref, plus
// untracked files). Returns null (after printing the error) when git or the
// ref is unavailable — the caller exits rather than silently showing a full
// pack the user asked to narrow.
function changedPaths(projectRoot, ref) {
  // Explain the first-run states in the user's terms rather than leaking
  // git plumbing ("fatal: bad revision 'HEAD'") — audit item C8.
  const history = historyState(projectRoot);
  if (!history.usable) {
    console.error(c.red("error:") + ` cannot diff against "${ref}" — ${history.reason}`);
    if (history.state === GIT_STATE.EMPTY) {
      console.error(c.gray("hint: ") + "make a commit first, or drop --diff for the full pack");
    }
    return null;
  }
  const changed = changedFiles(projectRoot, { since: ref });
  if (!changed.ok) {
    // An unresolvable ref is a usage error, not an empty diff — reporting it
    // as "nothing changed" would silently hand back the whole pack.
    console.error(c.red("error:") + ` git diff against "${ref}" failed (${changed.state})`);
    return null;
  }
  return new Set(changed.files);
}

export const help = `
Usage: doctrina context [<capability>] [--for "<task>"] [--concat]
                        [--budget <tokens>] [--diff <ref>] [--full]
       doctrina context --check [--write | --raise <scenario>=<n> --reason "<why>"]

Print the exact context pack for a task, in the documented read
order: product.md, the capability spec (when given — otherwise every
active spec), open changes, accepted ADRs. Skills are
listed name + description + when-trigger only — they are on-demand by
design. The change archive is excluded.

At a workspace root, where no one spec tree exists, it ranks the
registered projects against --for and prints the command that reads
each one's pack inside its repository.

The pack is LEAN by default: AGENTS.md is not repeated (your agent
loads it every turn), an accepted ADR is a digest — its title and the
opening of its Decision; \`doctrina show NNNN\` reads the rest — and
with --for the task's spec is sliced to its headers, Purpose and the
requirements and criteria the task matches, the others named by count.
--full restores every text whole.

Assembly is retrieval, not a dump. A token budget ALWAYS applies
(default ${DEFAULT_BUDGET}; set "context_budget": <n> in
.doctrina/config.json, or pass --budget). Over budget, accepted ADRs
degrade to title + summary — least relevant first — before anything is
dropped, and the report names what was given up. Naming a capability
also drops the ADRs scoped away from it; see \`doctrina decision scope\`.

Flags:
  --for "<task>"    Rank the pack by relevance to a task description, so
                    what survives the budget is what the task is about.
  --concat          Print the file contents (with separators) instead of
                    the list — ready to pipe into an agent. The budget
                    verdict goes to stderr, keeping stdout pure.
  --budget <n>      Token ceiling for this call, overriding the project's.
  --full            Every artifact whole: AGENTS.md included, specs not
                    sliced, ADRs not digested (the pre-0.19 pack).
  --check           Measure what a session opens with, the files loaded
                    every turn, the largest open task card and the largest
                    capability pack against "context_limits" in
                    .doctrina/config.json; exit 1 over a limit.
  --write           With --check, set a missing limit (measured + 10%) and
                    lower one the use has fallen under — never raise one.
  --raise <s>=<n>   With --check and --reason "<why>", raise scenario s
                    (session, always, card, pack) to n tokens, on the record.
  --reason "<why>"  The reason a --raise needs.
  --diff <ref>      Scope the stable artifacts (AGENTS.md, product.md,
                    specs, ADRs) to those changed since the git ref; open
                    changes are always included. The resume-session read.

Read-only. Exits 1 only when the pack's core alone exceeds the budget —
which the report explains rather than silently exceeding.
`;

// `context --check [--write | --raise <scenario>=<n> --reason "<why>"]`
// (change 0362): the four scenarios against their limits; exit 1 over one.
async function contextCheck(cmdFlags) {
  const projectRoot = process.cwd();
  if (!exists(path.join(projectRoot, ".doctrina"))) throw notADoctrinaProject();
  const raise = flagString(cmdFlags, "raise");
  if (raise !== undefined) {
    const m = raise.match(/^(session|always|card|pack)=(\d+)$/);
    const reason = (flagString(cmdFlags, "reason") ?? "").trim();
    if (!m || !reason) {
      console.error(c.red("error:") + ` --raise takes <scenario>=<tokens> (session, always, card or pack) and --reason "<why it has to grow>"`);
      return EXIT.USAGE;
    }
    raiseLimit(projectRoot, m[1], Number(m[2]), reason);
    console.log(c.yellow("raised ") + `${m[1]} to ${m[2]} tokens — "${reason}" recorded in .doctrina/config.json`);
    return EXIT.OK;
  }
  const measured = await measureContext(projectRoot);
  if (flagBool(cmdFlags, "write", false)) {
    const moved = tightenLimits(projectRoot, measured);
    for (const mv of moved) console.log(c.green(mv.from === null ? "set    " : "lowered") + ` ${mv.id} limit ${mv.from === null ? "" : `${mv.from} → `}${mv.to} tokens`);
    if (moved.length === 0) console.log(c.gray("no limit to set or lower — a limit only comes down; raising one takes --raise <scenario>=<n> --reason"));
  }
  const limits = readLimits(projectRoot);
  const rows = judge(measured, limits);
  console.log(c.bold("Context budget") + c.gray(" — tokens, estimated as characters / 4"));
  for (const r of rows) {
    const mark = r.tokens === null ? c.gray("–") : r.limit === null ? c.yellow("?") : r.over ? c.red("✗") : c.green("✓");
    const value = r.tokens === null ? "not measured" : `${r.tokens}`;
    const lim = r.limit === null ? "no limit" : `limit ${r.limit}`;
    console.log(`  ${mark} ${r.id.padEnd(8)} ${value.padStart(12)}  ${lim.padEnd(12)} ${c.gray(r.what + (r.largest ? ` — ${r.largest}` : ""))}`);
  }
  const over = rows.filter((r) => r.over);
  const unset = rows.filter((r) => r.limit === null && r.tokens !== null);
  if (over.length) {
    console.log(c.red("fail ") + `${over.map((r) => r.id).join(", ")} over ${over.length === 1 ? "its limit" : "their limits"} — cut what grew, or \`doctrina context --check --raise ${over[0].id}=<n> --reason "<why it has to grow>"\``);
    return EXIT.GATE;
  }
  if (unset.length) console.log(c.gray(`${unset.map((r) => r.id).join(", ")} ha${unset.length === 1 ? "s" : "ve"} no limit — \`doctrina context --check --write\` sets ${unset.length === 1 ? "it" : "them"} at the measured size + 10%`));
  else console.log(c.green("ok") + " every measured scenario is within its limit");
  return EXIT.OK;
}
