// @ts-check
import path from "node:path";
import { PROPERTY_MARKER, propertyLibraryIn } from "./properties.js";
import { readdirSync } from "node:fs";
import { exists, isDir, isFile, read } from "./fs-ops.js";
import { changeDeltaOps, specHeader } from "./scan.js";
import { parseAcceptanceCriteria, placeholderEvidence } from "./criteria.js";
import { loadSignoffs, signoffState } from "./signoff.js";
import { git, isRepo } from "./git.js";

// The coverage MODEL: how a spec's acceptance criteria are classified, what
// the tree's coverage adds up to, and the implementation state that
// arithmetic supports.
//
// It lives in lib/ rather than in `commands/coverage.js` because five other
// surfaces need these numbers — `status`, `review`, `validate`, `close` and
// `spec set --implementation auto` — and a command module is a RENDERER, not
// a place other commands reach into for data (audit finding F7). Before this
// split, six command modules imported functions out of each other's files;
// a test now forbids the pattern outright.
//
// Nothing here prints, and nothing here writes.

// Per-spec criterion rows — the full classification behind both the report
// and the --json output. Each row: { n, kind, missing?, skipped? }.
//
// A spec that declares a deliberate deferral — `Implementation: planned —
// <why>`, the exact escape hatch `validate` already honours — has its
// non-covered criteria remapped to kind "deferred": visible in every report,
// never a --strict failure. Declared debt and hidden debt stop being punished
// identically (0.11.0 field review item 4: one deferred capability poisoned
// the close of every unrelated change).
//
// `carry` (change 0299): the criteria a closing change WRITES, per touched
// capability. A criterion the change does not touch, unproven before it
// (bare or manual awaiting sign-off), is carried debt — remapped to
// "deferred" with `carried: true`, visible and never this close's failure.
// An absorb leaves its baseline criteria [unverified] on purpose; the first
// change on that spec could not close until it proved criteria it never
// went near. A citation that does not resolve stays gated wherever it sits.
//
// `texts` (change 0310): spec texts to read instead of the files — the specs
// as a change's deltas will leave them, so the close can ask its coverage
// question before it writes. `carryAll`: a change with no delta writes no
// criterion, so every unproven one is carried (change 0310).
export function collect(projectRoot, {
  only = /** @type {Set<string> | null} */ (null),
  carry = /** @type {Map<string, { texts: Set<string>, numbers: Set<number> }> | null} */ (null),
  texts = /** @type {Map<string, string> | null} */ (null),
  carryAll = false,
} = {}) {
  const specsDir = path.join(projectRoot, ".doctrina", "specs");
  const reports = [];
  /** @type {Map<string, boolean>} evidence file → is its suite skipped */
  const skippedOf = new Map();
  if (isDir(specsDir)) {
    const caps = new Set(readdirSync(specsDir));
    for (const cap of texts?.keys() ?? []) caps.add(cap);
    for (const cap of [...caps].sort()) {
      if (only && !only.has(cap)) continue;
      const specPath = path.join(specsDir, cap, "spec.md");
      if (!isFile(specPath) && !texts?.has(cap)) continue;
      const text = texts?.get(cap) ?? read(specPath);
      const criteria = parseAcceptanceCriteria(text).map((row) => row.body);
      if (criteria.length === 0) continue;
      const deferred = isDeclaredDeferral(text);
      const own = carryAll ? { texts: new Set(), numbers: new Set() } : carry?.get(cap) ?? null;
      const rows = criteria.map((crit, i) => {
        const row = classify(crit, i + 1, projectRoot, path.dirname(specPath), skippedOf);
        if (deferred && row.kind !== "covered") {
          return { ...row, kind: "deferred", was: row.kind };
        }
        if (own && (row.kind === "bare" || row.kind === "manual")
          && !own.numbers.has(i + 1) && !own.texts.has(criterionKey(crit))) {
          return { ...row, kind: "deferred", carried: true, was: row.kind };
        }
        return row;
      });
      // Where the proof runs (change 0313, field report P15, P28, P35): a
      // citation may say "(on windows)" or "(needs AEGIS_POSTGRES_URL)".
      // Still covered — the CI that runs it is the proof — but said, so a
      // proof this machine cannot run never reads as one it ran.
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].kind !== "covered") continue;
        const where = proofConditions(criteria[i]);
        if (where.on || where.needs.length > 0) rows[i] = { ...rows[i], ...where };
      }
      reports.push({ cap, specPath, rows, deferred });
    }
  }
  return ignoredProof(projectRoot, reports);
}

/**
 * A covered criterion whose cited proof git ignores is not proven (change
 * 0313, field report P26): no commit carries the file, so CI never sees it —
 * a YARA sample under an ignored `samples/` passed locally and broke CI. The
 * row becomes "unguarded", which fails --strict and names the file.
 * @param {string} projectRoot
 * @param {any[]} reports
 */
function ignoredProof(projectRoot, reports) {
  const tokens = [...new Set(reports.flatMap((rep) => rep.rows.filter((/** @type {any} */ r) => r.kind === "covered").flatMap((/** @type {any} */ r) => r.cited ?? r.evidence ?? [])))];
  if (tokens.length === 0 || !isRepo(projectRoot)) return reports;
  const ignored = new Set(git(projectRoot, ["check-ignore", "--", ...tokens]).lines.map((l) => l.trim()));
  if (ignored.size === 0) return reports;
  for (const rep of reports) {
    rep.rows = rep.rows.map((/** @type {any} */ r) => {
      const hit = r.kind === "covered" ? (r.cited ?? r.evidence ?? []).filter((/** @type {string} */ t) => ignored.has(t)) : [];
      return hit.length === 0 ? r : {
        kind: "unguarded", n: r.n, label: "its proof is ignored by git",
        reason: `${hit.map((/** @type {string} */ t) => `\`${t}\``).join(", ")} ${hit.length === 1 ? "is" : "are"} ignored (.gitignore): no commit carries ${hit.length === 1 ? "it" : "them"}, so CI never runs ${hit.length === 1 ? "it" : "them"} — stop ignoring the file, or cite one that is committed`,
      };
    });
  }
  return reports;
}

/**
 * Where a criterion's proof can run: "(on windows|linux|macos)" and
 * "(needs ENV_VAR[, ENV_VAR])" written after its citation (change 0313).
 * @param {string} criterion
 * @returns {{ on: string | null, needs: string[] }}
 */
export function proofConditions(criterion) {
  const on = /\(on (windows|linux|macos)\)/i.exec(criterion)?.[1]?.toLowerCase() ?? null;
  const needs = (/\(needs ([A-Z][A-Z0-9_]*(?:\s*,\s*[A-Z][A-Z0-9_]*)*)\)/.exec(criterion)?.[1] ?? "")
    .split(",").map((x) => x.trim()).filter(Boolean);
  return { on, needs };
}

/** This machine's platform, in the words a criterion uses. */
export const HERE = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" : "linux";

/** A criterion's text as a delta op and the spec both carry it: no number, one space. */
// Its mark and its "verified by" tail are left out: a criterion the change
// wrote [unverified] and flipped to [verified] once its test landed is still
// the one it wrote.
export function criterionKey(/** @type {string} */ text) {
  return String(text)
    .replace(/^\s*\d+\.\s+/, "")
    .replace(/^\s*\[[^\]]*\]\s*/, "")
    .replace(/\s+[—–-]+\s+verified by\b[\s\S]*$/i, "")
    .replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * The criteria a change's deltas write, per capability — what its close
 * gates (change 0299). A delta with no ops block replaces or adds the whole
 * spec: every criterion is its own, so the capability is left out and
 * nothing is carried.
 * @param {{ cap: string, ops: { verb: string | null, n?: number, value?: string }[] }[]} deltas
 */
export function criteriaWritten(deltas) {
  /** @type {Map<string, { texts: Set<string>, numbers: Set<number> }>} */
  const out = new Map();
  /** @type {Set<string>} */
  const whole = new Set();
  for (const { cap, ops } of deltas) {
    if (ops.length === 0) { whole.add(cap); continue; }
    const own = out.get(cap) ?? { texts: new Set(), numbers: new Set() };
    for (const op of ops) {
      if ((op.verb === "append-criterion" || op.verb === "replace-criterion") && op.value) own.texts.add(criterionKey(op.value));
      if (op.verb === "set-criterion" && op.n) own.numbers.add(op.n);
    }
    out.set(cap, own);
  }
  for (const cap of whole) out.delete(cap);
  return out;
}

/**
 * What the coverage step of `close <id>` will refuse (change 0300): each
 * criterion of the capabilities the change touches that is gated and not
 * covered, once the criteria the change does not write are carried. Empty
 * for a change with no delta — its close gates the whole tree, which
 * `next` reports on its own line.
 * @param {string} projectRoot
 * @param {string} changeDir
 * @returns {{ cap: string, n: number, kind: string, spec: string }[]}
 */
export function closeCoverageGaps(projectRoot, changeDir, { texts = /** @type {Map<string, string> | null} */ (null) } = {}) {
  const deltas = changeDeltaOps(changeDir);
  // No delta: the close carries every unproven criterion (change 0310) and
  // fails only on a citation that does not resolve, anywhere in the tree.
  // Given projected texts (the close's preflight), only what was projected
  // is asked: a REMOVED or unappliable delta is the apply step's to report.
  const only = deltas.length === 0 ? null
    : new Set(deltas.map((d) => d.cap).filter((cap) => !texts || texts.has(cap)));
  const carry = criteriaWritten(deltas);
  const out = [];
  for (const rep of collect(projectRoot, { only, carry: carry.size > 0 ? carry : null, texts, carryAll: deltas.length === 0 })) {
    for (const r of rep.rows) {
      if (r.kind === "covered" || r.kind === "deferred") continue;
      out.push({ cap: rep.cap, n: r.n, kind: r.kind, spec: path.relative(projectRoot, rep.specPath).split(path.sep).join("/") });
    }
  }
  return out;
}

// The declared-deferral escape hatch, matching validate's two-axis check:
// Implementation is "planned" WITH an explanatory note after the state word.
// A bare "planned" is an inventory claim, not a deferral, and gets no pass.
function isDeclaredDeferral(specText) {
  const implRaw = specHeader(specText, "Implementation");
  if (!implRaw) return false;
  const tokens = implRaw.trim().split(/\s+/);
  const word = (tokens[0] ?? "").replace(/[—-]+$/, "").toLowerCase();
  return word === "planned" && tokens.length > 1;
}

// Pure summary of coverage across the spec tree, for other commands
// (`status`, `review`) that need the numbers without the report output.
// Deferred criteria (declared deferral, see collect) are counted separately
// and excluded from the problem counts, matching the gate semantics.
export function summarize(projectRoot) {
  let totalCriteria = 0, totalCovered = 0, totalDangling = 0, totalConditional = 0, totalDeferred = 0;
  const perCap = [];
  for (const rep of collect(projectRoot)) {
    const covered = rep.rows.filter((r) => r.kind === "covered").length;
    const dangling = rep.rows.filter((r) => r.kind === "dangling").length;
    const conditional = rep.rows.filter((r) => r.kind === "conditional").length;
    const unguarded = rep.rows.filter((r) => r.kind === "unguarded").length;
    const deferred = rep.rows.filter((r) => r.kind === "deferred").length;
    totalCriteria += rep.rows.length;
    totalCovered += covered;
    totalDangling += dangling;
    totalConditional += conditional;
    totalDeferred += deferred;
    perCap.push({ cap: rep.cap, total: rep.rows.length, covered, dangling, conditional, unguarded, deferred });
  }
  // Absence is not approval (change 0057). Zero criteria used to project to
  // 100%, so the first number a new project read about itself was a perfect
  // score over nothing — and `doctor`, reading this same collection, warned.
  // `null` is the honest value: there is no ratio, and every view renders
  // that as "no criteria declared" the way trace already renders no anchors.
  const pct = totalCriteria === 0 ? null : Math.round((totalCovered / totalCriteria) * 100);
  return { perCap, totalCriteria, totalCovered, totalDangling, totalConditional, totalDeferred, pct };
}

// ---------------------------------------------------------------------------
// The derived Implementation state (audit finding F10)
// ---------------------------------------------------------------------------
//
// `**Implementation:**` was maintained from memory, and the `work` playbook
// asked the agent TWICE to advance a field whose correct value was already
// computed in the file next door: coverage knows, per spec, how many criteria
// cite proof that resolves — which is what "verified" means.
//
// So the value is derived, and only PROPOSED. Nothing here rewrites a header:
// `close` prints the `set-header` op, `validate` warns when the written value
// contradicts the arithmetic, and `spec set --implementation auto` applies it
// when a human or agent asks for it. A gate that silently edited the claim it
// is checking would be marking its own homework.
//
// "Resolves on disk" is the bar, not "was executed": `coverage --run` is the
// opt-in that runs the proof, and making a structural read depend on a test
// run would put a test suite inside `validate`. A criterion whose only proof
// is a skipped suite is already `conditional`, so it never counts as covered.

/**
 * The Implementation state a spec's coverage supports.
 *
 *   verified  every criterion is covered — no dangling, conditional or
 *             unguarded row, and at least one criterion exists.
 *   partial   at least one criterion is covered, but not all.
 *   planned   none is.
 *
 * A spec with no acceptance criteria has nothing to derive from, so it
 * returns null and every surface stays quiet about it.
 *
 * @returns {"verified"|"implemented"|"partial"|"planned"|null}
 */
export function deriveImplementation(row) {
  if (!row || row.total === 0) return null;
  const problems = row.dangling + row.conditional + row.unguarded + row.deferred;
  if (row.covered === row.total && problems === 0) {
    // Every proof resolves — but a criterion the author still marks
    // [unverified] is linked, not certified (change 0105). The ladder's
    // rung for "the code is there; I have not certified it" is
    // `implemented`, and the arithmetic may not climb past the mark.
    return (row.unverified ?? 0) > 0 ? "implemented" : "verified";
  }
  return row.covered > 0 ? "partial" : "planned";
}

/**
 * The derived state per capability, keyed by capability name — the one
 * arithmetic `validate`, `close` and `spec set --implementation auto` all
 * read, so the three can never propose different values.
 *
 * @returns {Map<string, {derived: string, covered: number, total: number, deferred: boolean, unverified: number}>}
 */
export function derivedImplementations(projectRoot, { only = /** @type {Set<string> | null} */ (null), texts = /** @type {Map<string, string> | null} */ (null) } = {}) {
  const out = new Map();
  for (const rep of collect(projectRoot, { only, texts })) {
    const row = {
      total: rep.rows.length,
      covered: rep.rows.filter((r) => r.kind === "covered").length,
      dangling: rep.rows.filter((r) => r.kind === "dangling").length,
      conditional: rep.rows.filter((r) => r.kind === "conditional").length,
      unguarded: rep.rows.filter((r) => r.kind === "unguarded").length,
      deferred: rep.rows.filter((r) => r.kind === "deferred").length,
      unverified: rep.rows.filter((r) => r.kind === "covered" && r.unverified).length,
    };
    const derived = deriveImplementation(row);
    if (derived) out.set(rep.cap, { derived, covered: row.covered, total: row.total, deferred: rep.deferred, unverified: row.unverified });
  }
  return out;
}

/**
 * Whether a written Implementation header contradicts what coverage supports,
 * and the op that would settle it.
 *
 * Two exemptions, both deliberate:
 *
 *  1. A state carrying a NOTE (`planned — backend deferred, see ADR 0007`).
 *     That is the declared-deferral escape hatch the coverage gate already
 *     honours, generalised: a note is where a human explains why the
 *     arithmetic is not the whole story, and prose written on purpose is not
 *     overruled by a count.
 *  2. `implemented` where the arithmetic supports `verified`. The ladder is
 *     planned -> partial -> implemented -> verified, and `implemented` is the
 *     rung that says "the code is there; I have not certified it". Understating
 *     by exactly that rung is the ladder working, not a stale header.
 *
 * Everything else that disagrees is reported — in BOTH directions. Claiming
 * `verified` with half the criteria bare is the obvious dishonesty; leaving
 * `planned` on a fully proven capability is the one that actually happens,
 * and it makes every reader distrust the field.
 */
export function implementationMismatch(written, derived) {
  if (!derived) return null;
  const raw = (written ?? "").trim();
  if (!raw) return { written: null, derived, op: `set-header Implementation: ${derived}` };
  const tokens = raw.split(/\s+/);
  const word = (tokens[0] ?? "").replace(/[—-]+$/, "").toLowerCase();
  if (tokens.length > 1) return null;
  if (word === derived) return null;
  if (word === "implemented" && derived === "verified") return null;
  return { written: word, derived, op: `set-header Implementation: ${derived}` };
}

// The criteria parser lives in ONE place (`lib/criteria.js`), whose own
// header has always claimed exactly that. It did not: this module carried a
// second implementation, so `coverage` and `show`/`why`/`validate` could
// disagree about what a criterion is — and did, the moment fences started
// being skipped in one of them (third audit, finding 4).

// ORCHESTRATION criteria (change 0029). Coverage measures CITATION: a
// criterion is covered when it cites a file that exists (and, since G3, a
// test whose suite is not skipped). That is the right test for "this
// function behaves", and the wrong one for "the pipeline ran at all".
//
// A criterion like "absence of the report is explicit and the step does not
// fail" is satisfied, on paper, by a job that executed zero cases and
// printed a well-written empty state — the citation resolves, the suite is
// not skipped, and the only visible signal is a tidy message saying nothing
// happened. Coverage calls that proven.
//
// Marking a criterion `[orchestration]` says: the claim is that a RUN
// happened, so the proof must be a fail-closed one. It cites a verify check
// by name (`verify:<check>`), and that check must declare an `expect` guard
// — the thing that turns "exit 0" into "exit 0 having actually done
// something". A named check without a guard is UNGUARDED: the criterion is
// not proven, and says so, instead of quietly counting as covered.
const ORCHESTRATION_MARKER = /^orchestration\b/;

function citedVerifyChecks(criterion) {
  const out = new Set();
  for (const m of criterion.matchAll(/`verify:([A-Za-z0-9_.-]+)`/g)) out.add(m[1]);
  return [...out];
}

// The marks that claim a test proves the criterion (change 0269).
const TESTED_MARKER = /^(?:verified|property)\b/;

/** Every verify check of the project, by name, with the command it runs. */
function verifyChecksOf(projectRoot) {
  /** @type {Map<string, string>} */
  const map = new Map();
  const configPath = path.join(projectRoot, ".doctrina", "verify.json");
  if (!isFile(configPath)) return map;
  try {
    const config = JSON.parse(read(configPath));
    for (const ch of Array.isArray(config?.checks) ? config.checks : []) {
      if (ch?.name) map.set(ch.name, String(ch.command ?? ch.run ?? ""));
    }
  } catch { /* an unreadable verify.json names no check */ }
  return map;
}

/** The manual checks verify.json declares, by name. */
function manualChecksOf(projectRoot) {
  /** @type {Map<string, any>} */
  const map = new Map();
  const configPath = path.join(projectRoot, ".doctrina", "verify.json");
  if (!isFile(configPath)) return map;
  try {
    const config = JSON.parse(read(configPath));
    for (const ch of Array.isArray(config?.checks) ? config.checks : []) {
      if (ch?.name && ch.type === "manual") map.set(ch.name, ch);
    }
  } catch { /* an unreadable verify.json names no check */ }
  return map;
}

/**
 * A [manual] criterion: covered once every manual check it names carries a
 * sign-off; otherwise a named gap with the command that closes it.
 * @param {string} criterion
 * @param {number} n
 * @param {string} projectRoot
 */
function classifyManual(criterion, n, projectRoot) {
  const manual = manualChecksOf(projectRoot);
  const named = citedVerifyChecks(criterion);
  const declared = named.filter((x) => manual.has(x));
  if (declared.length === 0) {
    return {
      kind: "manual", n, signed: false,
      reason: named.length > 0
        ? `${named.map((x) => `verify:${x}`).join(", ")} is not a manual check in .doctrina/verify.json — declare it ({"name": "${named[0]}", "type": "manual", "rubric": "…"})`
        : "cites no manual check — declare one in .doctrina/verify.json ({\"name\": \"qa\", \"type\": \"manual\", \"rubric\": \"…\"}) and cite `verify:qa`",
    };
  }
  const signoffs = loadSignoffs(projectRoot);
  const unsigned = declared.filter((x) => {
    const st = signoffState(projectRoot, manual.get(x), signoffs[x]).state;
    return st === "pending" || st === "expired";
  });
  if (unsigned.length > 0) {
    return { kind: "manual", n, signed: false, reason: `not signed off since the QA run — \`doctrina verify --signoff "${unsigned[0]}=<what the QA run covered>"\` once it passes` };
  }
  return { kind: "covered", n, evidence: [], unverified: false, missing: [], manual: true };
}

function guardedVerifyChecks(projectRoot) {
  const configPath = path.join(projectRoot, ".doctrina", "verify.json");
  if (!isFile(configPath)) return null;
  let config;
  try {
    config = JSON.parse(read(configPath));
  } catch {
    return null;
  }
  const map = new Map();
  for (const ch of Array.isArray(config?.checks) ? config.checks : []) {
    if (!ch?.name) continue;
    const exp = ch.expect;
    const guarded = Boolean(exp && typeof exp === "object"
      && (typeof exp.fail_if_output_matches === "string" || typeof exp.require_output_matches === "string"));
    map.set(ch.name, guarded);
  }
  return map;
}

function classifyOrchestration(criterion, n, projectRoot) {
  const named = citedVerifyChecks(criterion);
  if (named.length === 0) {
    return { kind: "unguarded", n, reason: "cites no verify check — an orchestration claim is proven by a fail-closed check, cited as `verify:<check>`" };
  }
  const checks = guardedVerifyChecks(projectRoot);
  if (checks === null) {
    return { kind: "dangling", n, missing: named.map((x) => `verify:${x}`) };
  }
  const unknown = named.filter((x) => !checks.has(x));
  if (unknown.length > 0) {
    return { kind: "dangling", n, missing: unknown.map((x) => `verify:${x}`) };
  }
  const unguarded = named.filter((x) => !checks.get(x));
  if (unguarded.length > 0) {
    return {
      kind: "unguarded",
      n,
      reason: `verify check${unguarded.length === 1 ? "" : "s"} ${unguarded.join(", ")} declare${unguarded.length === 1 ? "s" : ""} no "expect" guard — a check that exits 0 having run nothing would still pass it`,
    };
  }
  return { kind: "covered", n, evidence: [] };
}

// Decide whether a single criterion is covered, conditional, dangling, or bare.
// Where a criterion stops DESCRIBING and starts CITING.
//
// The tree's grammar for an acceptance criterion is "<observable signal> —
// verified by `<proof>`", and 212 of them across ten specs follow it. Both
// halves can contain backtick paths, and they mean opposite things: the paths
// after the marker are what the criterion offers as proof; the paths before it
// are the SCENARIO it describes.
//
// Change 0106 taught this module to report a cited path that does not resolve
// even when another one does — right, because one proof resolving does not
// make a second one true. But it could not see the halves, so a criterion that
// describes bad input by name was read as claiming that input as evidence.
// Criterion 72 of the gates spec says a loose `specs/legacy.md` draws a
// warning; those files exist only inside the test, and coverage reported them
// as unresolvable proof on every single run.
//
// A gate that always prints the same complaint teaches its reader to skip the
// line it prints it on, which costs more than the check was ever worth.
//
// Returns null for a criterion with no marker — then every backtick path is a
// claim, exactly as before, which is what a project not using this grammar
// gets.
const EVIDENCE_MARKER = /\b(?:verified|proven|evidenced|demonstrated)\s+by\b|\bverificad[oa]\s+por\b/i;

function evidenceClause(criterion) {
  const m = EVIDENCE_MARKER.exec(criterion);
  return m ? criterion.slice(m.index) : null;
}

function classify(criterion, n, projectRoot, specDir, skippedOf = /** @type {Map<string, boolean>} */ (new Map())) {
  // An orchestration criterion is judged on its GUARD, not on whether a
  // cited file exists — the whole point is that existence proves nothing here.
  const marker = criterion.match(/^\[([^\]]+)\]/)?.[1]?.toLowerCase() ?? "";
  if (ORCHESTRATION_MARKER.test(marker)) {
    return classifyOrchestration(criterion, n, projectRoot);
  }

  // A manual QA proof (change 0279): judged by a person, recorded as the
  // sign-off of a manual verify check — never a file that exists.
  if (/^manual\b/.test(marker)) return classifyManual(criterion, n, projectRoot);

  const cited = extractBacktickPaths(criterion);
  const checks = verifyChecksOf(projectRoot);
  // A [verified] criterion proven by the verify checks it names is covered,
  // whatever else its prose mentions (`.doctrina/`, a command).
  if (TESTED_MARKER.test(marker)) {
    const named = citedVerifyChecks(criterion);
    if (named.length > 0 && named.every((x) => checks.has(x))) return { kind: "covered", n, evidence: [], unverified: false, missing: [] };
  }
  if (cited.length === 0) {
    const placeholder = placeholderEvidence(criterion);
    return placeholder ? { kind: "bare", n, placeholder } : { kind: "bare", n };
  }
  const missing = [];
  const resolved = [];
  // The author's own mark, carried on the row (change 0105): a criterion
  // marked [unverified] whose proof resolves is evidence LINKED, not a
  // certification — the mark is flipped when the test proves it, and until
  // then the derived Implementation may not read "verified" off it.
  const unverified = /^unverified\b/.test(marker);
  // Proof lives in the project (change 0106). `path.resolve` happily
  // followed `../other/app.py` and `C:/Windows/notepad.exe` out of the tree,
  // and `exists` accepted a directory — `tests/` — as the file that proves a
  // claim. A path outside the root, or a directory, is not evidence: it is
  // reported as missing with the reason, and the criterion is not covered
  // by it.
  const root = path.resolve(projectRoot);
  const inside = (abs) => abs === root || abs.startsWith(root + path.sep);
  // Directories and bare names cited next to a resolving proof are prose
  // MENTIONS ("every file under `src/`"), not claims of evidence; they are
  // not reported on a covered row. Alone, they leave the criterion dangling.
  const mentions = [];
  for (const token of cited) {
    const candidates = path.isAbsolute(token)
      ? [path.resolve(token)]
      : [path.resolve(projectRoot, token), path.resolve(specDir, token)];
    const hit = candidates.find(exists);
    if (!hit) {
      missing.push(token);
      continue;
    }
    if (!inside(hit)) {
      missing.push(`${token} (outside the project)`);
      continue;
    }
    if (!isFile(hit)) {
      missing.push(`${token} (a directory, not a file)`);
      mentions.push(token);
      continue;
    }
    const isTest = looksLikeTestFile(token);
    // One read per evidence file, not one per criterion that cites it
    // (change 0249): a suite that proves forty criteria was read and
    // scanned forty times, on every `prime`, `status` and `validate`.
    let skipped = false;
    if (isTest && isFile(hit)) {
      if (!skippedOf.has(hit)) skippedOf.set(hit, testSuiteIsSkipped(read(hit)));
      skipped = skippedOf.get(hit) === true;
    }
    resolved.push({ token, isTest, skipped, hit });
  }
  if (resolved.length === 0) return { kind: "dangling", n, missing };
  // A `[property]` criterion claims something of EVERY input (change 0254):
  // the test it cites must be one that generates its inputs. An example
  // test proves three cases; calling that proof of a universal claim is the
  // false confidence this gate exists against.
  if (PROPERTY_MARKER.test(marker)) {
    const generating = resolved.find((r) => r.isTest && !r.skipped && propertyLibraryIn(read(r.hit)) !== null);
    if (!generating) {
      return {
        kind: "unguarded", n, label: "property claim is proven by no property",
        reason: `${resolved.map((r) => `\`${r.token}\``).join(", ")} generates no input — a [property] criterion is proven by a property-based test (Hypothesis \`@given\`, fast-check \`fc.property\`, jqwik \`@Property\`, proptest), or it is an example and its mark is [verified]`,
      };
    }
  }
  // A [verified] criterion is proven by a test (change 0269). Any file that
  // existed counted — "verified by `AGENTS.md`" read 100% under --strict
  // with nothing run. What proves it now: a test, a file a verify check
  // runs, or a verify check named. When reading the file IS the proof — a
  // package manifest, a template, a page of docs — the mark says so:
  // [inspected], counted as covered and shown apart.
  if (TESTED_MARKER.test(marker)) {
    // A skipped test is still a test: the criterion is then conditional, below.
    const tested = resolved.some((r) => r.isTest)
      || resolved.some((r) => [...checks.values()].some((command) => command.includes(r.token)))
      || citedVerifyChecks(criterion).some((x) => checks.has(x));
    if (!tested) {
      return {
        kind: "unguarded", n, label: "verified by no test",
        reason: `${resolved.map((r) => `\`${r.token}\``).join(", ")} ${resolved.length === 1 ? "is" : "are"} not a test — cite the test or the verify check (\`verify:<check>\`) that proves it, or mark it [inspected] when reading the file is the proof`,
      };
    }
  }
  // Runnable evidence: the resolving test-shaped citations, recorded so
  // `coverage --run` can execute them (existence → passing proof).
  const evidence = resolved.filter((r) => r.isTest && !r.skipped).map((r) => r.token);
  // Real proof = a non-test artifact, or a test file whose suite runs. If the
  // only thing that resolves is a skipped test, the criterion is conditional.
  const hasRealProof = resolved.some((r) => !r.isTest || !r.skipped);
  // `missing` rides along on a covered row: one citation resolving does
  // not make the other one true, and the report names it (change 0106).
  if (hasRealProof) {
    // A `missing` entry may carry its reason — "x.md (a directory, not a
    // file)" — so recover the bare token before asking where it was written.
    const clause = evidenceClause(criterion);
    const isClaimed = (entry) => {
      if (clause === null) return true;
      const token = entry.replace(/\s+\([^)]*\)$/, "");
      return clause.includes(`\`${token}\``);
    };
    const claims = missing.filter((m) =>
      !mentions.some((d) => m.startsWith(`${d} `))
      && /[\\/]/.test(m) && !/[\\/]$/.test(m)
      && isClaimed(m));
    return { kind: "covered", n, evidence, cited: resolved.map((r) => r.token), unverified, missing: claims, inspected: /^inspected\b/.test(marker) };
  }
  return { kind: "conditional", n, skipped: resolved.map((r) => r.token), evidence: [], unverified, missing };
}

// A cited path is a test file when it sits under a tests directory or carries
// a test/spec/e2e filename marker — the only files skip-detection applies to.
function looksLikeTestFile(token) {
  if (/(?:^|\/)(?:tests?|__tests__|specs?|e2e)\//i.test(token)) return true;
  if (/(?:\.|_|-)(?:test|spec|e2e)\.[a-z0-9]+$/i.test(token)) return true;
  if (/(?:^|\/)test_[^/]+\.py$/i.test(token)) return true;
  // .NET names the class, not the folder: `Core.Tests/BodyTests.cs`. The case
  // is the marker — `Contest.cs` and `Latest.cs` are not tests (change 0414).
  if (/Tests?\.(?:cs|fs|vb)$/.test(token)) return true;
  // An end-to-end harness named for it: `scripts/e2e-packed.mjs`.
  if (/(?:^|\/)e2e[-_][^/]+\.[a-z0-9]+$/i.test(token)) return true;
  return false;
}

// Heuristic, dependency-free "is this whole test file gated off?" check: the
// first test construct in the file is a skip/todo (e.g. the Prisma e2e suite
// wrapped in `describe.skip`). A file whose first suite runs is treated as
// real proof even if it has an incidental `it.skip` later — that keeps the
// false-positive rate low without parsing the file. Python skip decorators
// and a module-level `pytest.skip` count too.
function testSuiteIsSkipped(text) {
  const m = text.match(
    /\b(x(?:describe|context|it|test)|(?:describe|context|suite|it|test|specify)\s*\.\s*(?:skip|todo)|(?:describe|context|suite|it|test|specify))\s*\(/,
  );
  if (m) {
    const head = m[1];
    if (/^x/.test(head) || /\.\s*(?:skip|todo)/.test(head)) return true;
  }
  if (/@(?:pytest\.mark\.skip|unittest\.skip)\b/.test(text)) return true;
  if (/^\s*pytest\.skip\s*\(/m.test(text)) return true;
  return false;
}

// Backtick spans that look like repository file paths. Mirrors the
// validate stale-link heuristic: a token is a path if it has a slash or a
// file extension and is not a URL/placeholder.
function extractBacktickPaths(text) {
  const out = new Set();
  for (const m of text.matchAll(/`([^`]+)`/g)) {
    const token = m[1].trim();
    if (looksLikePath(token)) out.add(token);
  }
  return [...out];
}

function looksLikePath(s) {
  if (!s) return false;
  if (/^(https?:|mailto:|ftp:|#|@)/i.test(s)) return false;
  if (/[\s<>*?{}]/.test(s)) return false;
  const hasSlash = s.includes("/");
  const hasExt = /\.[a-z0-9]{1,8}$/i.test(s);
  if (!hasSlash && !hasExt) return false;
  if (s.startsWith("-")) return false;
  return true;
}
/**
 * How many of the criteria a change writes are proven, after its specs are
 * applied (change 0375). The close's last line used to say "verified" on a
 * change whose every criterion was deferred: the word named a step that ran,
 * and a reader took it for proof.
 * @param {string} projectRoot
 * @param {Map<string, { texts: Set<string>, numbers: Set<number> }>} carry
 * @returns {{ written: number, proven: number, deferred: number }}
 */
export function proofTally(projectRoot, carry) {
  const reports = collect(projectRoot, { only: new Set(carry.keys()) });
  let written = 0;
  let proven = 0;
  let deferred = 0;
  for (const rep of reports) {
    const own = carry.get(rep.cap);
    if (!own) continue;
    const criteria = parseAcceptanceCriteria(read(rep.specPath)).map((r) => r.body);
    rep.rows.forEach((/** @type {any} */ row, /** @type {number} */ i) => {
      if (!own.numbers.has(i + 1) && !own.texts.has(criterionKey(criteria[i] ?? ""))) return;
      written += 1;
      if (row.kind === "covered") proven += 1;
      else if (row.kind === "deferred") deferred += 1;
    });
  }
  return { written, proven, deferred };
}
