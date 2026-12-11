// @ts-check
import path from "node:path";
import process from "node:process";
import { readdirSync } from "node:fs";
import { exists, isDir, isFile, mkdirp, read, relPath, walk, write } from "../lib/fs-ops.js";
import { readTemplate, locateTemplatesDir, substitute } from "../lib/templates.js";
import * as idx from "../lib/index-json.js";
import { today } from "../lib/dates.js";
import { flagBool, flagString, flagGivenWithoutValue } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { suggest } from "../lib/suggest.js";
import { EXIT, notADoctrinaProject } from "../lib/exit-codes.js";
import { parseFrontmatter } from "../lib/doc-model.js";
import { git, GIT_STATE } from "../lib/git.js";
import { FIX_SHAPED, FIX_SHAPED_SUBJECT, fold, skillSlug } from "../lib/lexicon.js";
import { artifactNameError } from "../lib/names.js";
import { lessonReport, lessonScaffold, PROMOTE_AT, reinforce, STALE_DAYS } from "../lib/lessons.js";
import { gateFrontmatter, parseSkillScore, scoreLine, skillEvalSuite, SKILL_AXES, SKILL_MIN_SCORE, SKILL_NATURES } from "../lib/skill-gate.js";

const SUBCOMMANDS = ["new", "list", "sync", "suggest", "reinforce", "audit"];

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json", "force", "write", "lesson"], string: ["since", "from-error", "domain", "nature", "score"] };

export async function run(positional, flags) {
  const sub = positional[0];
  if (!SUBCOMMANDS.includes(sub)) {
    console.error(c.red("error:") + ` unknown skill subcommand "${sub ?? ""}"`);
    const guess = suggest(sub, SUBCOMMANDS);
    console.error(c.gray("hint: ") + (guess
      ? `did you mean \`doctrina skill ${guess}\`?`
      : `available: ${SUBCOMMANDS.join(", ")}`));
    return 2;
  }
  if (sub === "new") return skillNew(positional.slice(1), flags);
  if (sub === "sync") return skillSync();
  if (sub === "suggest") return skillSuggest(positional.slice(1), flags);
  if (sub === "reinforce") return skillReinforce(positional.slice(1));
  if (sub === "audit") return skillReport();
  return skillList();
}

// Surface (and optionally scaffold) skills worth capturing (review 2026-06-27
// passive-user feature #6). A skill exists so a hard-won lesson is not relearned
// by the next agent/session; the framework otherwise never pulls you toward
// writing one. `skill suggest` scans for fix-shaped work — the textbook case for
// a skill — from two deterministic sources and lists candidates whose lesson is
// not yet captured: archived change proposals, and the git commit history
// (ADR 0013). The archive only fills if a team runs the `doctrina change`
// lifecycle, so without the git source `suggest` is inert in most repos. With
// --write it scaffolds a stub per candidate, pre-seeded from the source so the
// human/agent only fills the body. Both sources are a pattern match — a hint,
// never a decision (ADR 0005); skills are still authored, never generated.


// How far back the git source looks when --since is not given, and how many
// candidates we print before collapsing the rest into a "+N more" line.
const GIT_LOG_LIMIT = 200;
const MAX_SHOWN = 20;

// A skill drafted from the ERROR that taught the lesson (change 0029).
//
// `suggest` used to fire only after the fact — a skill was born when the
// agent remembered to write one, which is to say after the incident had
// already cost a session. The moment the lesson actually exists is the
// moment the error is on screen, and that text carries exactly what a
// trigger needs: the paths, the identifiers, the message itself.
//
// The draft is a SEED, not a skill. It fills the trigger — the field a
// human is least likely to write in a matchable form — and leaves the
// procedure to the person who just solved it.
const ERROR_STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "has", "was",
  "were", "not", "but", "you", "your", "are", "its", "it's", "can", "could",
  "would", "should", "will", "when", "then", "than", "there", "their", "been",
  "error", "warning", "failed", "failure", "exception", "traceback", "at",
  "line", "file", "in", "on", "of", "to", "is", "a", "an", "no", "if",
  // Stack-trace furniture and modal verbs: present in almost every error,
  // distinctive in none, and they crowd out the words that identify one.
  "most", "recent", "call", "calls", "last", "raise", "raised", "throw",
  "thrown", "must", "one", "none", "self", "return", "returns", "def",
  "module", "stack", "trace", "during", "handling", "above", "occurred",
  "caused", "unexpected", "invalid", "expected", "got", "value", "values",
]);

export function draftFromError(text) {
  const raw = String(text ?? "").trim();
  if (raw === "") return null;

  // Paths and file references: the most matchable thing an error carries.
  const paths = [...new Set(
    (raw.match(/[\w.@-]+(?:[/\\][\w.@-]+)+(?:\.\w{1,6})?|[\w-]+\.(?:py|js|mjs|cjs|ts|tsx|yml|yaml|json|feature|go|rb|java|rs|sh|toml|ini|env)\b/g) ?? [])
      .map((p) => p.replace(/[.,;:)\]]+$/, "")),
  )].slice(0, 4);

  // ALL_CAPS identifiers: env vars, error codes, constants.
  const identifiers = [...new Set(raw.match(/\b[A-Z][A-Z0-9_]{2,}\b/g) ?? [])].slice(0, 4);

  // Quoted fragments are usually the operative part of the message — but a
  // traceback quotes its own filenames, and repeating a path already
  // captured above buys nothing.
  const quoted = [...new Set(
    [...raw.matchAll(/["'`]([^"'`\n]{4,60})["'`]/g)].map((m) => m[1].trim()),
  )].filter((q) => !paths.includes(q)).slice(0, 2);

  // Distinctive words, most frequent first — the fallback when an error
  // carries no structure at all.
  const counts = new Map();
  for (const w of fold(raw).match(/[a-z][a-z0-9_-]{3,}/g) ?? []) {
    if (ERROR_STOP.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const keywords = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([w]) => w)
    .slice(0, 6);

  // The trigger, built to be MATCHED: concrete tokens first, prose second.
  const anchors = [...quoted, ...identifiers, ...keywords.slice(0, 3)].slice(0, 4);
  const wherePart = paths.length > 0 ? `, or work touches ${paths.slice(0, 2).map((p) => `\`${p}\``).join(" / ")}` : "";
  const when = anchors.length > 0
    ? `The task hits ${anchors.map((a) => `"${a}"`).join(" / ")}${wherePart}.`
    : `The task reproduces: ${firstLine(raw).slice(0, 90)}.`;

  // The slug seeds from identifiers first, then keywords — deduped on the
  // NORMALISED token, so AXE_SEVERITY and the "axe_severity" the same error
  // also mentions do not both land in the name.
  const seedTokens = [];
  const seenToken = new Set();
  for (const token of [...identifiers.map((i) => fold(i)), ...keywords]) {
    const norm = fold(token).replace(/[^a-z0-9]/g, "");
    if (norm === "" || seenToken.has(norm)) continue;
    seenToken.add(norm);
    seedTokens.push(token);
    if (seedTokens.length === 4) break;
  }
  const slug = skillSlug(seedTokens.join("-") || firstLine(raw)) || "captured-error";

  return {
    slug,
    when,
    keywords,
    paths,
    identifiers,
    excerpt: raw.split(/\r?\n/).slice(0, 12).join("\n"),
    source: "error",
  };
}

function firstLine(text) {
  return String(text).split(/\r?\n/).find((l) => l.trim() !== "")?.trim() ?? "";
}

// Preview or scaffold one error-seeded draft.
function writeErrorDraft(projectRoot, draft, doWrite) {
  const skillsDir = path.join(projectRoot, ".doctrina", "skills");
  const target = path.join(skillsDir, `${draft.slug}.md`);

  if (!doWrite) {
    console.log(c.bold("Skill draft") + c.gray(" — seeded from the error you just hit:"));
    console.log("");
    console.log(`  ${c.cyan("slug")}   ${draft.slug}`);
    console.log(`  ${c.cyan("when")}   ${draft.when}`);
    if (draft.paths.length > 0) console.log(`  ${c.cyan("paths")}  ${draft.paths.join(", ")}`);
    console.log("");
    if (exists(target)) {
      console.log(c.yellow("note: ") + `${relPath(projectRoot, target)} already exists — writing would skip it`);
    }
    console.log(c.gray("Scaffold it: ") + c.cyan("doctrina skill suggest --from-error <text|file> --write"));
    console.log(c.gray("The trigger is drafted; the procedure is yours to write while you still remember it."));
    return 0;
  }

  if (exists(target)) {
    console.log(c.yellow("skip   ") + ` ${draft.slug} (already exists)`);
    return 0;
  }

  const tpl = read(path.join(locateTemplatesDir(), "skill.md.template"));
  let body = substitute(tpl, { SKILL_NAME: draft.slug });
  // Fill the trigger — the field a human is least likely to write in a form
  // anything can match, and the one `context` ranks on.
  body = body.replace(
    /^when: .*$/m,
    `when: ${draft.when.replace(/\r?\n/g, " ")}`,
  );
  body += `\n<!-- Seeded from an error. The failure to capture:\n\n${draft.excerpt}\n-->\n`;

  mkdirp(skillsDir);
  write(target, body, { force: false });

  const index = idx.load(projectRoot);
  const date = today();
  idx.addSkill(index, {
    id: draft.slug,
    path: `.doctrina/skills/${draft.slug}.md`,
    description: parseFrontmatter(body, "description") ?? "<edit me — one-sentence summary>",
    last_updated: date,
  });
  idx.touch(index, date);
  idx.save(projectRoot, index);

  console.log(c.green("created") + ` ${relPath(projectRoot, target)}`);
  console.log(c.gray("The trigger is drafted from the error. Write the procedure while you still remember it,"));
  console.log(c.gray("then fill `description:` — `doctrina validate` warns on a trigger nothing can match."));
  return 0;
}

function skillSuggest(args, flags) {
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const doWrite = flagBool(flags, "write", false);
  const since = flagString(flags, "since");

  // --from-error: draft from the failure that is on screen RIGHT NOW,
  // rather than waiting for the lesson to be remembered later. When given,
  // it is the only source — this is a specific request, not a survey.
  // A value-taking flag written without a value is a usage error, not a
  // silent fall-through to the survey — `--from-error` with nothing after
  // it would otherwise run the ordinary scan and look like it worked.
  if (flagGivenWithoutValue(flags, "from-error")) {
    console.error(c.red("error:") + " --from-error needs the error text, or a path to a file holding it");
    return 2;
  }
  const fromError = flagString(flags, "from-error");
  if (fromError !== undefined) {
    if (fromError === "" || fromError === null) {
      console.error(c.red("error:") + " --from-error needs the error text, or a path to a file holding it");
      return 2;
    }
    // A path is read; anything else is taken as the text itself.
    const asPath = path.resolve(projectRoot, fromError);
    const text = isFile(asPath) ? read(asPath) : fromError;
    const draft = draftFromError(text);
    if (!draft) {
      console.error(c.red("error:") + " --from-error was given nothing to draft from");
      return 2;
    }
    return writeErrorDraft(projectRoot, draft, doWrite);
  }

  const skillsDir = path.join(projectRoot, ".doctrina", "skills");
  const existingFiles = isDir(skillsDir) ? walk(skillsDir).filter((f) => f.endsWith(".md")) : [];
  const existing = new Set(existingFiles.map((f) => path.basename(f, ".md")));
  // A lesson may already be captured under a DIFFERENT slug (0.11.0 field
  // review item 11: the human names the skill after the lesson, not after the
  // change id — "tela-preta-crash-de-render..." for change 0049). Two extra
  // dedup signals: an existing skill whose body cites the candidate's change
  // id / commit hash, and token-overlap similarity between the slugs.
  const existingBodies = existingFiles.map((f) => ({ slug: path.basename(f, ".md"), body: read(f) }));
  const captured = (cand) => {
    if (existing.has(cand.slug)) return true;
    for (const sk of existingBodies) {
      if (cand.id && sk.body.includes(cand.id)) return true;
      if (cand.from && sk.body.includes(cand.from)) return true;
      if (slugSimilarity(cand.slug, sk.slug) >= 0.5) return true;
    }
    return false;
  };

  // Two deterministic sources, deduped by slug. `seen` guards against a lesson
  // appearing twice (e.g. a fix committed and later archived as a change).
  /** @type {SkillCandidate[]} */
  const candidates = [];
  const seen = new Set();

  // Source 1 — archived change proposals with a fix-shaped folder name.
  const archiveDir = path.join(projectRoot, ".doctrina", "changes", "archive");
  if (isDir(archiveDir)) {
    for (const name of readdirSync(archiveDir).sort()) {
      if (!isDir(path.join(archiveDir, name))) continue;
      const id = name.replace(/^\d{4}-\d{2}-\d{2}-/, "");
      if (!FIX_SHAPED.test(id)) continue;
      const slug = skillSlug(id);
      if (seen.has(slug)) continue;
      /** @type {SkillCandidate} */
      const cand = { id, slug, source: "change", from: name };
      if (captured(cand)) continue; // captured (any slug) or cited by an existing skill
      const proposal = path.join(archiveDir, name, "proposal.md");
      cand.why = isFile(proposal) ? firstWhyLine(read(proposal)) : "";
      seen.add(slug);
      candidates.push(cand);
    }
  }

  // Source 2 — fix-shaped commits in the git history (ADR 0013). Archive wins a
  // slug collision: a `## Why` paragraph is a richer seed than a subject line.
  for (const cand of gitFixCommits(projectRoot, { since, limit: GIT_LOG_LIMIT })) {
    if (seen.has(cand.slug) || captured(cand)) continue;
    seen.add(cand.slug);
    candidates.push(cand);
  }

  if (candidates.length === 0) {
    console.log(c.gray("no uncaptured fix-shaped lessons found in .doctrina/changes/archive/ or the git history"));
    console.log(c.gray("(scans archived changes and fix-shaped commits — pass --since <ref> to widen the git window;"));
    console.log(c.gray(" skills are written by humans, so this only surfaces candidates — `doctrina skill new <slug>` to author one)"));
    return 0;
  }

  if (!doWrite) {
    console.log(c.bold("Skill candidates") + c.gray(" — fix-shaped lessons not yet captured:"));
    console.log("");
    for (const cand of candidates.slice(0, MAX_SHOWN)) {
      console.log(`  ${c.cyan(cand.slug.padEnd(28))} ${c.gray(provenance(cand))}`);
      if (cand.why) console.log(`    ${c.gray(cand.why.slice(0, 90))}`);
    }
    const hidden = candidates.length - MAX_SHOWN;
    if (hidden > 0) console.log(c.gray(`  … +${hidden} more`));
    console.log("");
    console.log(c.gray(`${candidates.length} candidate${candidates.length === 1 ? "" : "s"}. Scaffold them: `) + c.cyan("doctrina skill suggest --write"));
    return 0;
  }

  // --write: scaffold a stub per candidate, pre-seeded from its source.
  const templatesDir = locateTemplatesDir();
  const tplPath = path.join(templatesDir, "skill.md.template");
  const tpl = read(tplPath);
  mkdirp(skillsDir);
  const index = idx.load(projectRoot);
  const date = today();
  let created = 0;
  for (const cand of candidates) {
    const target = path.join(skillsDir, `${cand.slug}.md`);
    if (exists(target)) {
      console.log(c.yellow("skip   ") + ` ${cand.slug} (already exists)`);
      continue;
    }
    let body = substitute(tpl, { SKILL_NAME: cand.slug });
    if (cand.why) {
      // Drop the originating lesson into the body so authoring is "fill", not "start".
      body += `\n<!-- ${seedLabel(cand)}. The lesson to capture:\n${cand.why}\n-->\n`;
    }
    write(target, body, { force: false });
    idx.addSkill(index, {
      id: cand.slug,
      path: `.doctrina/skills/${cand.slug}.md`,
      description: parseFrontmatter(body, "description") ?? "<edit me — one-sentence summary>",
      last_updated: date,
    });
    console.log(c.green("created") + ` ${relPath(projectRoot, target)}`);
    created += 1;
  }
  if (created > 0) {
    idx.touch(index, date);
    idx.save(projectRoot, index);
  }
  console.log("");
  console.log(c.green("ok") + ` scaffolded ${created} skill stub${created === 1 ? "" : "s"} — fill the description/when/body, then \`doctrina index rebuild\``);
  return 0;
}

// One-line origin shown next to a candidate slug.
function provenance(cand) {
  return cand.source === "commit" ? `from commit ${cand.ref}` : `from ${cand.from}`;
}

// The label seeded into a scaffolded skill body so the author knows where the
// lesson came from.
function seedLabel(cand) {
  return cand.source === "commit"
    ? `Candidate from commit ${cand.ref}`
    : `Candidate from change "${cand.id}"`;
}

// Source 2 for `skill suggest`: fix-shaped commits in the git history (ADR
// 0013). Deterministic — a regex on the subject, never a read of the diff
// (ADR 0005 semantic-fidelity ceiling). Returns [] silently when this is not a
// git repo, git is absent, or the --since ref is unknown, so the command
// degrades to archive-only rather than erroring.
function gitFixCommits(projectRoot, { since, limit }) {
  // US (0x1f) between fields, RS (0x1e) between records — robust against any
  // newline or punctuation inside a subject or body.
  const format = "%H%x1f%s%x1f%b%x1e";
  const args = ["log", "--no-merges", `--format=${format}`];
  if (since) args.push(`${since}..HEAD`);
  else args.push("-n", String(limit));

  const r = git(projectRoot, args);
  if (r.state !== GIT_STATE.OK || !r.stdout) return [];

  /** @type {SkillCandidate[]} */
  const out = [];
  const seen = new Set();
  for (const record of r.stdout.split("\x1e")) {
    const [sha, subject = "", body = ""] = record.replace(/^\r?\n/, "").split("\x1f");
    if (!sha || !sha.trim()) continue;
    if (!FIX_SHAPED_SUBJECT.test(subject)) continue;
    const slug = commitSlug(subject);
    if (!slug || seen.has(slug)) continue; // first commit wins a duplicate lesson
    seen.add(slug);
    const firstBodyLine = body.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? "";
    out.push({
      id: slug,
      slug,
      source: "commit",
      ref: sha.trim().slice(0, 9),
      why: subject.trim() + (firstBodyLine ? ` — ${firstBodyLine}` : ""),
    });
  }
  return out;
}

// Derive a skill slug from a commit subject: drop a conventional-commit
// "type(scope): " prefix and hand the rest to the shared slug, which folds.
function commitSlug(subject) {
  return skillSlug(subject.replace(/^[a-z]+(?:\([^)]*\))?!?\s*:\s*/i, ""));
}

// Token-overlap similarity between two kebab slugs (Jaccard over meaningful
// tokens). "0049-fix-tela-preta-render" vs "tela-preta-crash-de-render-sem-
// error-boundary" share tela/preta/render → high overlap even though the
// human renamed the skill after the lesson. Deterministic; never semantic.
function slugSimilarity(a, b) {
  const toks = (s) => new Set(
    String(s).split("-").filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !SLUG_NOISE.has(t)),
  );
  const A = toks(a);
  const B = toks(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter += 1;
  return inter / (A.size + B.size - inter);
}

// Fix-shaped verbs and connectives carry no lesson identity — without this,
// every "fix-..." candidate looks 30% similar to every "fix-..." skill.
const SLUG_NOISE = new Set([
  "fix", "bug", "hotfix", "patch", "the", "and", "for", "with", "sem", "com",
  "que", "nao", "por", "para", "una", "uma", "dos", "das",
]);

function firstWhyLine(proposalText) {
  const m = proposalText.match(/##\s*Why\s*\r?\n+([^\r\n][^\r\n]*)/i);
  if (!m) return "";
  const line = m[1].trim();
  return /^<!--/.test(line) ? "" : line;
}

function skillNew(args, flags) {
  const name = args[0];
  const nameError = artifactNameError(name, "skill name");
  if (nameError) {
    console.error(c.red("error:") + ` ${nameError} (e.g. "db-migration")`);
    return 2;
  }
  const force = flagBool(flags, "force", false);
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  const skillsDir = path.join(projectRoot, ".doctrina", "skills");
  mkdirp(skillsDir);
  const targetPath = path.join(skillsDir, `${name}.md`);
  if (exists(targetPath) && !force) {
    console.error(c.red("error:") + ` ${relPath(projectRoot, targetPath)} already exists (pass --force to overwrite)`);
    return 1;
  }

  // A lesson (change 0201) is a skill with `kind: lesson` and a domain: one
  // rule learned from one failure, loaded with that capability's tasks.
  const lesson = flagBool(flags, "lesson", false);
  const domain = flagString(flags, "domain");
  if (!lesson && domain !== undefined) {
    console.error(c.red("error:") + " --domain belongs to --lesson (a lesson is attached to a capability)");
    return 2;
  }
  if (lesson && (!domain || !/^[a-z0-9][a-z0-9-]*$/.test(domain))) {
    console.error(c.red("error:") + " --lesson needs --domain <capability> — the capability whose tasks the lesson bites");
    return 2;
  }
  // The Skill Gate (change 0202): six questions scored 0–2 decide whether
  // the knowledge earns a skill; the nature shapes its eval suite.
  const nature = flagString(flags, "nature");
  const scoreRaw = flagString(flags, "score");
  if (lesson && (nature !== undefined || scoreRaw !== undefined)) {
    console.error(c.red("error:") + " --nature and --score gate a skill, not a lesson — a lesson is the cheap form and needs no gate");
    return 2;
  }
  if (nature !== undefined && !SKILL_NATURES.includes(nature)) {
    console.error(c.red("error:") + ` --nature must be one of ${SKILL_NATURES.join(", ")} (got "${nature}")`);
    return 2;
  }
  let scores = [];
  let forced = false;
  if (scoreRaw !== undefined) {
    const parsed = parseSkillScore(scoreRaw);
    if (parsed.error) {
      console.error(c.red("error:") + ` ${parsed.error}`);
      return 2;
    }
    scores = parsed.scores;
    if (parsed.total < SKILL_MIN_SCORE) {
      if (!force) {
        console.error(c.red("refused:") + ` ${name} scores ${scoreLine(scores)} — below the Skill Gate floor of ${SKILL_MIN_SCORE}`);
        console.error(c.gray("hint: ") + "write it as a lesson (`skill new --lesson --domain <capability>`), a spec requirement, or not at all; --force writes it anyway and records that");
        return EXIT.GATE;
      }
      forced = true;
    }
  }
  const tpl = lesson
    ? { body: lessonScaffold(name, /** @type {string} */ (domain), today()), source: "built-in" }
    : readTemplate(projectRoot, "skill.md.template");
  let body = lesson ? tpl.body : substitute(tpl.body, { SKILL_NAME: name });
  const gateLines = gateFrontmatter(nature, scores, forced);
  const eol = body.includes("\r\n") ? "\r\n" : "\n";
  if (gateLines.length) body = body.replace(/^(name:[^\n]*\n)/m, (m) => m + gateLines.join(eol) + eol);
  write(targetPath, body, { force });
  console.log(c.green("created") + ` ${relPath(projectRoot, targetPath)}` +
    (tpl.source === "project" ? c.gray(" (project template)") : "") +
    (scores.length ? c.gray(` (gate ${scoreLine(scores)}${forced ? ", forced" : ""})`) : ""));
  if (nature !== undefined) {
    const suitePath = path.join(projectRoot, ".doctrina", "evals", `skill-${name}.json`);
    if (exists(suitePath) && !force) {
      console.log(c.gray("kept    ") + `${relPath(projectRoot, suitePath)} (exists)`);
    } else {
      mkdirp(path.dirname(suitePath));
      write(suitePath, JSON.stringify(skillEvalSuite(name, nature), null, 2) + "\n", { force: true });
      console.log(c.green("created") + ` ${relPath(projectRoot, suitePath)} ` + c.gray("(3 agent cases: fires, stays quiet, holds — rewrite the prompts and patterns)"));
    }
  }

  const date = today();
  const index = idx.load(projectRoot);
  idx.addSkill(index, {
    id: name,
    path: `.doctrina/skills/${name}.md`,
    // Seed the index from the scaffolded frontmatter so a fresh skill does
    // not immediately trip validate's description-drift check. Matches how
    // deriveIndex (index rebuild) reads the description.
    description: parseFrontmatter(body, "description") ?? "<edit me — one-sentence summary>",
    last_updated: date,
  });
  idx.touch(index, date);
  idx.save(projectRoot, index);
  console.log(c.green("indexed") + ` skill "${name}"`);
  console.log("");
  console.log(c.gray("hint: ") + "fill the description and when frontmatter fields, then run `doctrina index rebuild` to update index.json");
  return 0;
}

// One more time the same lesson mattered (change 0201). The count is what
// `skill audit` reads to propose a promotion.
function skillReinforce(args) {
  const name = args[0];
  if (!name) {
    console.error(c.red("error:") + " skill reinforce requires <name>");
    return 2;
  }
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const file = path.join(projectRoot, ".doctrina", "skills", `${name}.md`);
  if (!isFile(file)) {
    console.error(c.red("error:") + ` no skill "${name}" under .doctrina/skills/`);
    return 2;
  }
  const text = read(file);
  if ((parseFrontmatter(text, "kind") ?? "").toLowerCase() !== "lesson") {
    console.error(c.red("error:") + ` "${name}" is a skill, not a lesson (kind: lesson) — only lessons are reinforced`);
    return 2;
  }
  const next = reinforce(text, today());
  if (next === null) {
    console.error(c.red("error:") + ` ${relPath(projectRoot, file)} has no frontmatter`);
    return 1;
  }
  write(file, next, { force: true });
  const count = Number.parseInt(parseFrontmatter(next, "reinforced") ?? "0", 10);
  console.log(c.green("reinforced") + ` ${name} — ${count} time${count === 1 ? "" : "s"}` +
    (count >= PROMOTE_AT ? c.yellow(` (a promotion candidate — \`doctrina skill audit\`)`) : ""));
  return 0;
}

// What the lessons add up to: promote, merge, retire.
function skillReport() {
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);
  const { lessons, promote, merge, stale } = lessonReport(projectRoot, today());
  console.log(c.bold("Lessons") + c.gray(` (${lessons.length} in .doctrina/skills/)`));
  if (lessons.length === 0) {
    console.log(c.gray("  none yet — `doctrina skill new <name> --lesson --domain <capability>` records one"));
    return 0;
  }
  console.log("");
  console.log(c.bold("  Promote") + c.gray(` (reinforced ${PROMOTE_AT}+ times — make it a spec requirement, an ADR or a skill, then retire the lesson)`));
  for (const l of promote) console.log(`    ${l.name}  ${c.gray(`${l.reinforced}× · ${l.domain ?? "no domain"}`)}  ${l.rule}`);
  if (promote.length === 0) console.log(c.gray("    none"));
  console.log(c.bold("  Merge") + c.gray(" (same domain, mostly the same words)"));
  for (const m of merge) console.log(`    ${m.a} + ${m.b}  ${c.gray(`${m.domain} · ${Math.round(m.overlap * 100)}% overlap`)}`);
  if (merge.length === 0) console.log(c.gray("    none"));
  console.log(c.bold("  Stale") + c.gray(` (not reinforced in ${STALE_DAYS} days — still true?)`));
  for (const l of stale) console.log(`    ${l.name}  ${c.gray(`last ${l.last}`)}`);
  if (stale.length === 0) console.log(c.gray("    none"));
  return 0;
}

function skillSync() {
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  const skillsDir = path.join(projectRoot, ".doctrina", "skills");
  if (!isDir(skillsDir)) {
    console.log(c.gray("no skills directory; nothing to sync"));
    return 0;
  }

  const files = walk(skillsDir).filter((f) => f.endsWith(".md"));
  const index = idx.load(projectRoot);
  const date = today();
  let synced = 0;

  for (const f of files) {
    const id = path.basename(f, ".md");
    const desc = parseFrontmatter(read(f), "description");
    if (!desc) {
      console.log(c.yellow("skip   ") + ` ${id} (no description frontmatter)`);
      continue;
    }
    // A description still in the template's `<...>` form is not "up to
    // date" (change 0111): it is a file nobody wrote yet, and mirroring it
    // into the index is what put the placeholder in every context pack.
    if (/^<[^<>]*>$/.test(desc.trim())) {
      console.log(c.yellow("scaffold") + ` ${id} — description is still the scaffold's placeholder; write description/when, then sync`);
      continue;
    }
    const entry = (index.artifacts.skills ?? []).find((s) => s.id === id);
    if (!entry) {
      idx.addSkill(index, {
        id,
        path: `.doctrina/skills/${id}.md`,
        description: desc,
        last_updated: date,
      });
      console.log(c.green("indexed") + ` ${id}`);
      synced += 1;
    } else if (entry.description !== desc) {
      entry.description = desc;
      entry.last_updated = date;
      console.log(c.green("synced ") + ` ${id}`);
      synced += 1;
    }
  }

  if (synced > 0) {
    idx.touch(index, date);
    idx.save(projectRoot, index);
  }
  console.log("");
  console.log(c.green("ok") + ` ${synced} skill${synced === 1 ? "" : "s"} synced, ${files.length - synced} already up to date`);
  return 0;
}

function skillList() {
  const projectRoot = process.cwd();
  ensureDoctrinaProject(projectRoot);

  const skillsDir = path.join(projectRoot, ".doctrina", "skills");
  if (!isDir(skillsDir)) {
    console.log(c.gray("no skills directory; create one with `doctrina skill new <name>`"));
    return 0;
  }

  const files = walk(skillsDir).filter((f) => f.endsWith(".md"));
  if (files.length === 0) {
    console.log(c.gray("no skills found in .doctrina/skills/"));
    return 0;
  }

  console.log(c.bold("Skills:"));
  console.log("");
  for (const f of files) {
    const text = read(f);
    const name = parseFrontmatter(text, "name") ?? path.basename(f, ".md");
    const desc = parseFrontmatter(text, "description") ?? c.gray("<missing description>");
    console.log(`  ${c.cyan(name.padEnd(24))}  ${desc}`);
  }
  console.log("");
  console.log(c.gray(`${files.length} skill${files.length === 1 ? "" : "s"}`));
  return 0;
}


function ensureDoctrinaProject(projectRoot) {
  if (!exists(path.join(projectRoot, ".doctrina"))) {
    throw notADoctrinaProject();
  }
}

export const help = `
Usage: doctrina skill <subcommand>

Manage on-demand procedural memory — specialised "how to do X"
knowledge loaded only when relevant.

Subcommands:
  new <name>    Scaffold a new skill from the template and index
                it. Name must match [a-z][a-z0-9-]*.
                --lesson --domain <capability> scaffolds a LESSON instead:
                one rule learned from one failure (kind: lesson), loaded
                into that capability's task packs when config "lessons"
                is true.
                --score "f,s,k,r,v,c" runs the Skill Gate: six scores 0-2
                (${SKILL_AXES.join(", ")});
                below ${SKILL_MIN_SCORE} of 12 the skill is refused (exit 1) unless
                --force. --nature ${SKILL_NATURES.join("|")} records the
                nature and scaffolds .doctrina/evals/skill-<name>.json, a
                3-case agent suite (fires, stays quiet, holds).
  reinforce <name>
                Count one more time a lesson mattered (reinforced: +1,
                last_reinforced: today).
  audit         Lessons to promote (reinforced 3+ times), to merge (same
                domain, mostly the same words) and to retire (not
                reinforced in 90 days). Read-only.
  list          Print one line per skill with name + description.
                Read-only.
  sync          Copy each skill's frontmatter description into
                .doctrina/index.json so the index never drifts
                from the frontmatter (single source of truth).
  suggest [--write] [--since <ref>] [--from-error <text|file>]
                Surface fix-shaped lessons not yet captured as skills,
                from two sources: archived change proposals and the git
                commit history (ADR 0013). --write scaffolds a stub per
                candidate (pre-seeded from its source) to fill in.
                --since <ref> scans commits in <ref>..HEAD instead of the
                last 200 (e.g. --since v0.7.0).

                --from-error <text|file> drafts ONE skill from the failure
                on screen right now, instead of waiting for the lesson to
                be remembered later. It fills the \`when:\` trigger from the
                error's own paths, identifiers and message — the field a
                human is least likely to write in a form anything can
                match, and the one \`context\` ranks on. The procedure stays
                yours to write. Add --write to scaffold it.

Skills are written by humans, not generated. See docs/en/skills.md
for the design rationale and the distinction from specs / AGENTS.md /
the rejected memory/ folder.
`;
