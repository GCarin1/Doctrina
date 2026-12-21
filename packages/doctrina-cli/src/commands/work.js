// @ts-check
import { highRiskOf } from "../lib/risk-approval.js";
import { guardConfig, redactSecrets } from "../lib/secret-guard.js";
import path from "node:path";
import process from "node:process";
import { eolOf, exists, isDir, isFile, mkdirp, read, relPath, withEol, write } from "../lib/fs-ops.js";
import { readdirSync } from "node:fs";
import { flagString, flagBool, flagAll } from "../lib/args.js";
import { qarg } from "../lib/shell.js";
import * as idx from "../lib/index-json.js";
import { c } from "../lib/colors.js";
import { assessBrief } from "../lib/clarity.js";
import { locateTemplatesDir, substitute } from "../lib/templates.js";
import { findWorkspace, projectAt, readWorkspace } from "../lib/workspace.js";
import { readDelivery, resolveDeliveryId, sectionText } from "../lib/delivery.js";
import { EXIT, notADoctrinaProject } from "../lib/exit-codes.js";
import { listHeader } from "../lib/scan.js";
import { changeNew, reindexChange, addAffectedSpec, fillChange } from "../lib/change-ops.js";
import { classify, directSignals, trackLines } from "../lib/triage-model.js";
import { printPlaybookTemplate } from "../lib/playbook.js";
import { specShape } from "../lib/spec-ops.js";
import { changedFiles } from "../lib/git.js";
import { slugFromPrompt, fold, CONFIDENT_MARGIN } from "../lib/lexicon.js";
import { rankCapabilities, rankCapabilitiesByDiff, similarChanges, SIMILAR_CHANGE_DAYS } from "../lib/work-model.js";
import { isChangeId, refuseChangeRef } from "../lib/project.js";
import { nextChangeNumber } from "../lib/change-numbers.js";
import { withProjectLock } from "../lib/lock.js";
export { rankCapabilities, rankCapabilitiesByDiff } from "../lib/work-model.js";

// `work` is the second half of the no-ceremony path (ADR 0005): a brief
// prompt ("add login") becomes a fully scaffolded change plus a playbook
// the host agent executes — context, spec deltas, tasks, implementation,
// then the analyze → apply → verify → archive → validate close (verify =
// `doctrina verify` + `doctrina coverage`, since archive now refuses
// unproven verification). The CLI's own language processing stops at
// slugging and term counting; everything semantic is the agent's job.

// Flags this command accepts. Declared HERE, with the command, so
// adding a command never requires editing the entrypoint — the gap that
// let six flags ship undeclared and silently swallow a positional (C3).
export const flags = { boolean: ["json", "chore", "design", "force", "from-diff", "no-spec", "quiet"], string: ["capability", "consolidate", "delivery", "id", "resume", "title", "what", "scope", "task"] };

export async function run(positional, flags) {
  const projectRoot = process.cwd();
  if (!exists(path.join(projectRoot, ".doctrina"))) {
    throw notADoctrinaProject();
  }
  // --consolidate <cap> (change 0206): a spec only ever grew — every change
  // appended, nothing took a requirement out — and a field review of 0.17
  // asked for "a command to consolidate a spec from time to time". It is an
  // ordinary change pinned to the capability, with its own playbook: the
  // agent decides what is redundant or superseded (ADR 0005), and the ops
  // take it out.
  const consolidate = flags.has("consolidate") ? flagString(flags, "consolidate") : null;
  if (consolidate !== null) {
    if (!consolidate || /** @type {unknown} */ (consolidate) === true || !/^[a-z][a-z0-9-]*$/.test(consolidate)) {
      console.error(c.red("error:") + " --consolidate needs the capability whose spec to consolidate");
      return EXIT.USAGE;
    }
    if (!isFile(path.join(projectRoot, ".doctrina", "specs", consolidate, "spec.md"))) {
      console.error(c.red("error:") + ` capability "${consolidate}" has no spec at .doctrina/specs/${consolidate}/spec.md`);
      return EXIT.USAGE;
    }
    flags.set("capability", consolidate);
    flags.set("force", true);
    if (!flags.has("title")) flags.set("title", `consolidate ${consolidate}`);
  }
  const asked = consolidate
    ? `Consolidate the ${consolidate} spec: merge requirements and criteria that say the same thing, drop what a later one superseded — no behaviour changes.`
    : positional.join(" ").trim();
  // A credential in the request never reaches the change (change 0401): the
  // prompt lands under ## Why and the title in the H1, where the close's own
  // secret scan then refused a file the CLI wrote.
  const cfgGuard = guardConfig(projectRoot);
  const guardedPrompt = redactSecrets(asked, cfgGuard);
  const prompt = guardedPrompt.text;
  const titleFlag = flagString(flags, "title");
  const guardedTitle = titleFlag ? redactSecrets(titleFlag, cfgGuard) : null;
  if (guardedTitle) flags.set("title", guardedTitle.text);
  const redacted = [...new Set([...guardedPrompt.found, ...(guardedTitle?.found ?? [])])];
  if (redacted.length > 0) {
    console.log(c.yellow("secret: ") + `the request carries a credential (${redacted.join(", ")}) — the change records it as <redacted: …>. Keep the value out of every file: read it from an environment variable or a secret store, and rotate it, since it was shown.`);
  }

  // --delivery <id> (change 0222): the change is this repository's part of a
  // workspace delivery. Checked BEFORE anything is scaffolded, so a typo or a
  // repository the delivery was never routed to opens nothing.
  let delivery = null;
  let deliveryStory = "";
  if (flags.has("delivery")) {
    const resolved = resolveDeliveryFor(projectRoot, flagString(flags, "delivery"));
    if (resolved.error) {
      console.error(c.red("error:") + ` ${resolved.error}`);
      if (resolved.hint) console.error(c.gray("hint: ") + resolved.hint);
      return resolved.code;
    }
    delivery = resolved.id;
    deliveryStory = resolved.story ?? "";
  }

  // --resume <id>: reprint the playbook for an existing open change rather than
  // open a new one (review G1 — `work "continue"` used to slug the word and
  // fabricate a junk `NNNN-continue` change the operator had to delete).
  if (flags.has("resume")) {
    return resumeChange(projectRoot, flagString(flags, "resume"), delivery);
  }

  // --from-diff backfills from code already written (review F8): the
  // working-tree changes are the input, so no prompt is required.
  const fromDiff = flagBool(flags, "from-diff", false);
  const chore = flagBool(flags, "chore", false) || flagBool(flags, "no-spec", false);
  let files = [];
  if (fromDiff) {
    files = changedFiles(projectRoot).files;
    if (files.length === 0) {
      console.error(c.red("error:") + " --from-diff found no working-tree changes to backfill from");
      console.error(c.gray("hint: ") + "make (or stage) the code changes first, then run `doctrina work --from-diff`");
      return 1;
    }
  }

  if (!prompt && !fromDiff) {
    console.error(c.red("error:") + " work requires a prompt (quote it if it contains spaces)");
    console.error(c.gray("hint: ") + "example: doctrina work \"add login with email and password\"");
    return 2;
  }

  // A thin, resume-shaped prompt ("continue", "prossiga", ...) while a change
  // is open is almost certainly "finish what's open", not "start a change named
  // after that word". Suggest resuming instead of creating noise; --force opens
  // a new change anyway. The match is a deterministic stoplist, not language
  // understanding (still ADR 0005).
  if (!fromDiff && !flagBool(flags, "force", false) && isResumeIntent(prompt)) {
    const open = openChanges(projectRoot);
    if (open.length > 0) {
      printResumeSuggestion(open);
      return 0;
    }
  }

  // DUPLICATE CHECK (change 0215). A request that mostly repeats a change
  // already open, or archived in the last two weeks, is held before a second
  // copy is scaffolded: an archived change is out of every default read, and
  // a field review found the person asking for "the doctrina work" of work
  // already closed. A term match can be wrong, so --force proceeds.
  if (!fromDiff && !consolidate && prompt && !flagBool(flags, "force", false)) {
    const similar = similarChanges(projectRoot, prompt);
    if (similar.length > 0) {
      console.error(c.yellow("hold:") + " this request reads like a change that already exists:");
      for (const s of similar.slice(0, 3)) {
        console.error(`  ${c.cyan(s.id)}  ${s.title}` + c.gray(` — ${s.where} (${s.path}); shared: ${s.shared.join(", ")}`));
      }
      console.error("");
      const top = similar[0];
      console.error(top.where === "archived"
        ? `If it is the same work, it is done: tell the human it is archived at ${top.path}.`
        : `If it is the same work, continue it: ${c.cyan(`doctrina work --resume ${top.id}`)}`);
      console.error(c.gray("If it is new work, open it anyway: ") + c.cyan(`doctrina work --force "<request>"`) +
        c.gray(` (open changes and the last ${SIMILAR_CHANGE_DAYS} days of the archive are compared)`));
      return EXIT.PRECONDITION;
    }
  }

  // LANE CHECK (change 0029). `work` was the default answer to every
  // request, so a broken workflow or a suite that ran nothing became a
  // change with a proposal, tasks and a spec delta — ceremony spent on a
  // diagnosis, and a close that attested to nothing. A runtime-shaped
  // prompt is stopped here, once, with the diagnosis path named. It is a
  // deterministic term match and it can be wrong, so --force proceeds and
  // the message says so.
  // The verdict is computed for EVERY prompt, not only the ones the hold
  // applies to (change 0042). It used to be calculated, printed and thrown
  // away, so an archived proposal never recorded which lane the change was
  // born in — no report could say what kind of work the team does, and the
  // classifier had no set of right and wrong answers to be calibrated
  // against. It is recorded as HISTORY: a gate never reads it to decide.
  const verdict = prompt ? classify(prompt) : null;
  const forced = flagBool(flags, "force", false);
  if (!fromDiff && !chore && !forced) {
    if (verdict && verdict.lane === "runtime" && verdict.confident) {
      console.error(c.yellow("hold:") + " this reads as a RUNTIME problem, not a change of behaviour");
      console.error(c.gray(`signals: ${[...new Set(verdict.scores.runtime.hits)].slice(0, 6).join(", ")}`));
      console.error("");
      console.error("Nothing here says the spec is wrong — diagnose the running system first:");
      console.error(`  ${c.cyan(`doctrina triage "${prompt.length > 60 ? `${prompt.slice(0, 59)}…` : prompt}"`)}`);
      console.error("");
      console.error(c.gray("If the requirement really is missing, open the change anyway:"));
      console.error(c.gray("  doctrina work --force \"<prompt>\"   ·   or --chore for wiring already specified"));
      // PRECONDITION: the work may be perfectly valid; this project has
      // simply not been diagnosed yet. A gate code (1) would read as
      // "the prompt is bad" and invite rewording it forever.
      return EXIT.PRECONDITION;
    }
  }

  // THE DIRECT TRACK (change 0255). An edit that changes nothing a spec says
  // opens nothing: the answer is the three tracks and the two commands that
  // remain. Only the words that cannot mean behaviour decide it, and naming
  // a capability, a delivery or an id says the author already chose.
  if (prompt && verdict && !fromDiff && !chore && !forced &&
      !flags.has("capability") && !flags.has("delivery") && !flags.has("id")) {
    const hits = directSignals(prompt, verdict);
    if (hits.length > 0) {
      console.log(c.green("direct:") + ` no change to open — this reads as an edit that changes nothing a spec says ${c.gray(`(signals: ${[...new Set(hits)].slice(0, 6).join(", ")})`)}`);
      console.log(`  Edit it, run ${c.cyan("doctrina verify")}, and commit. No proposal, no delta, no close.`);
      console.log("");
      console.log("The tracks, by what the request changes:");
      for (const line of trackLines()) console.log(line);
      console.log("");
      console.log(c.gray("If it does change behaviour, or deserves a record: ") +
        c.cyan(`doctrina work --force "<request>"`) + c.gray("  ·  ") + c.cyan(`doctrina work --chore "<request>"`));
      return EXIT.OK;
    }
  }

  const pinned = flagString(flags, "capability");
  if (pinned && !/^[a-z][a-z0-9-]*$/.test(pinned)) {
    console.error(c.red("error:") + ` invalid capability "${pinned}" (lowercase letters, digits, hyphens)`);
    return 2;
  }

  const effPrompt = prompt || `backfill specs from ${files.length} changed file${files.length === 1 ? "" : "s"}`;
  // --title separates the short display name from the full brief: the title
  // drives the slug and the proposal H1; the whole prompt still lands, intact,
  // under ## Why. Without it a long prompt used to become a 900-char H1.
  const title = flagString(flags, "title") ?? effPrompt;
  // The id is what a person types and what sorts a backlog, so it stays short;
  // the title is what a person reads, so it stays whole (change 0070). With
  // `--title` the author has already made that split, so the slug follows the
  // title they chose; without it, the slug is the prompt's first content words
  // and the H1's title half is the prompt, so the two halves stop being the
  // same sentence twice.
  const slug = flags.has("title")
    ? slugify(title.replace(/<redacted:[^>]*>/g, " "))
    : (prompt ? slugFromPrompt(prompt) : "backfill");
  // The number is read and the folder created under one lock (change 0250):
  // read apart, eight parallel `work` opened three changes numbered 0003.
  const opened = withProjectLock(projectRoot, () => {
    const candidate = flagString(flags, "id") ?? `${nextChangeNumber(projectRoot)}-${slug}`;
    if (!isChangeId(candidate)) return { id: candidate, code: null };
    return { id: candidate, code: changeNew([candidate, title], flags) };
  });
  const id = opened.id;
  if (opened.code === null) {
    console.error(c.red("error:") + ` invalid change id "${id}" (lowercase letters, digits, hyphens)`);
    return 2;
  }
  if (opened.code !== 0) return opened.code;

  // The CLI reduces a prompt to an id deterministically; it cannot write a
  // good short name, and ADR 0005 says it must not try. So it says how to get
  // one, once, where the author is already looking.
  if (!flags.has("title") && !flags.has("id") && prompt) {
    console.error(c.gray("note:  ") +
      `id derived from the prompt — \`--title "<short name>"\` gives a shorter one ` +
      "and keeps the full prompt under ## Why");
  }

  // Stamp the lane the classifier read, and — when the operator went a
  // different way — what they did instead. Recording only the agreements
  // would make the calibration set exactly the one that needs no
  // calibrating; the disagreements are the data.
  writeLane(projectRoot, id, verdict, { forced, chore, fromDiff });

  // Record the prompt verbatim as the change's Why — the raw intent has
  // one home, and it is the proposal, not the playbook output. For --from-diff,
  // also record the changed files so the backfill's input is in the artifact.
  const proposalPath = path.join(projectRoot, ".doctrina", "changes", id, "proposal.md");
  if (isFile(proposalPath)) {
    const txt = read(proposalPath);
    let why = effPrompt;
    if (fromDiff) {
      const list = files.slice(0, 30).map((f) => `- \`${f}\``).join("\n");
      const more = files.length > 30 ? `\n- … and ${files.length - 30} more` : "";
      why = `${effPrompt}\n\nBackfilled from working-tree changes:\n${list}${more}`;
    }
    // CRLF-tolerant: templates may be checked out with \r\n on Windows.
    let updated = txt.replace(/(## Why\r?\n\r?\n)<!--[\s\S]*?-->[ \t]*\r?\n?/, `$1${why}\n`);
    if (updated === txt) updated = txt.replace(/(## Why\r?\n)/, `$1\n${why}\n`);
    if (pinned) {
      updated = updated.replace(/^(-\s+\*\*Affects specs:\*\*).*$/m, `$1 ${pinned}`);
    }
    if (delivery) {
      updated = updated.replace(/^(-[ \t]+\*\*Lane:\*\*[^\r\n]*)/m, `$1\n- **Delivery:** ${delivery}`);
    }
    if (updated !== txt) write(proposalPath, withEol(updated, eolOf(txt)), { force: true });
  }

  // Capability hint: term overlap for a prompt, changed-file overlap for a diff
  // (review F10 — rank by what the working tree touched, not just prompt words).
  const allChanged = fromDiff ? files : changedFiles(projectRoot).files;
  const diffMatches = pinned ? [] : rankCapabilitiesByDiff(projectRoot, allChanged);
  // A delivery's change is ranked by its story too (second audit, change
  // 0233): the title of a tracker item rarely names the capability — "lock
  // the account after 3 wrong passwords" — while its story says "login".
  const promptMatches = pinned || fromDiff ? [] : rankCapabilities(projectRoot, deliveryStory ? `${effPrompt}\n${deliveryStory}` : effPrompt);
  let matches = pinned ? [] : (fromDiff ? diffMatches : promptMatches);
  // The only spec is the guess (change 0291): a repository with one
  // capability scaffolded no delta when the prompt shared no term with it,
  // and said "likely a new capability" about the code the spec describes.
  if (!pinned && !fromDiff && matches.length === 0) {
    const specsDir = path.join(projectRoot, ".doctrina", "specs");
    const only = isDir(specsDir) ? readdirSync(specsDir).filter((d) => isFile(path.join(specsDir, d, "spec.md"))) : [];
    if (only.length === 1) matches = [/** @type {any} */ ({ id: only[0], score: 0, path: `.doctrina/specs/${only[0]}/spec.md`, only: true })];
  }
  const capability = pinned ?? matches[0]?.id ?? null;
  const clarity = assessBrief(effPrompt, { kind: "prompt" });

  // The delta is scaffolded whenever the CLI can NAME the capability — from
  // --capability, or from a prompt ranking whose winner leads the runner-up
  // by a real margin (change 0044). It was historically the only 100%
  // hand-authored file in the flow, and the one whose missing **Operation:**
  // header exploded days later at analyze (operator review 2026-07-19 §3.2);
  // leaving the default path hand-authoring it left the failure in place for
  // every run that did not pin. A wrong, obvious file costs less than an
  // absent, silent one — so the guess is MARKED as one, and below the margin
  // nothing is written at all: a weak guess in the wrong folder is worse
  // than no file.
  //
  // Only the PROMPT ranking scaffolds. The diff ranker scores on its own
  // scale (path/citation points, no density term), so CONFIDENT_MARGIN does
  // not transfer to it, and a backfill normally touches several capabilities
  // at once — one scaffolded winner would be the wrong shape there.
  const winner = promptMatches[0];
  const onlySpec = /** @type {any} */ (matches[0])?.only ? matches[0] : null;
  // And only when the request NAMES the capability (change 0377): in the
  // dogfood comparison ten of twelve requests for a new capability landed in
  // an existing spec they shared a few words with, and undoing it took a
  // manual rm -r and a stale Affects header.
  const guess = winner && winner.margin >= CONFIDENT_MARGIN && winner.named ? winner : onlySpec;
  const scaffolded = chore || !capability || (!pinned && !guess)
    ? null
    : scaffoldDelta(projectRoot, { id, capability, guess, runnerUp: promptMatches[1] ?? null });

  // A guessed delta names the capability as surely as a pinned one: the
  // header says what the folder says (change 0207). It stayed empty for
  // every unpinned `work`, so the proposal claimed no spec while its delta
  // targeted one.
  if (scaffolded) addAffectedSpec(projectRoot, id, scaffolded.capability);

  // The proposal is written in two passes — `changeNew` scaffolds it, the
  // lines above stamp the lane and the pinned specs — so its index entry is
  // re-derived HERE, from the finished file. Indexing at the end of the first
  // pass is what made every `doctrina work` leave the tree failing `validate`
  // on the very next command (change 0076).
  reindexChange(projectRoot, id);

  // The plan written as the change opens (change 0406, field report
  // 2026-12-18): `work` left an empty What and three empty boxes, nothing
  // said so until a `change check` someone had to remember, and a change
  // sat hollow for hours. --what / --scope / --task write them now, the
  // same way `change fill` does.
  const filling = ["what", "scope", "task"].some((f) => flagAll(flags, f).length > 0);
  if (filling) {
    const filled = fillChange(projectRoot, id, { what: flagAll(flags, "what"), scope: flagAll(flags, "scope"), tasks: flagAll(flags, "task") });
    if (filled.error) {
      console.error(c.red("error:") + ` ${filled.error}`);
      return filled.code;
    }
    console.log(c.green("filled ") + `${id}: ${filled.done.join(", ")}`);
  }

  // --quiet: registering backlog, not starting now (operator review §3.7 — 19
  // works printed 19 identical 50-line playbooks). One line per change; the
  // playbook is reprintable on demand with --resume.
  if (flagBool(flags, "quiet", false)) {
    console.log("");
    console.log(c.green("opened ") + c.cyan(id) +
      c.gray(` — playbook on demand: doctrina work --resume ${id}`));
    if (!filling) console.log(c.yellow("plan: ") + `What and the tasks are still the scaffold's — \`doctrina change fill ${id} --what "…" --task "<task> | Files: <paths> | Verify: <command>"\` (or pass --what and --task to work); check and close refuse it until then`);
    return 0;
  }

  console.log("");
  // Opened for a delivery (change 0329): the delivery playbook has already
  // given the orchestration, and the ~70-line change playbook printed again
  // after it was read as noise in the workspace rounds. The steps in short,
  // the delta written for it, and where the full playbook is.
  const forDelivery = flagString(flags, "delivery");
  if (forDelivery && !consolidate && !chore) {
    console.log(c.bold(`${title} — change ${id}`) + c.gray(` · delivery ${forDelivery}`));
    if (scaffolded) console.log(c.gray(`delta: .doctrina/changes/${id}/specs/${scaffolded.capability}/delta.md (${scaffolded.op})`));
    else if (matches[0]) console.log(c.gray(`likely capability: ${matches[0].id} — not named in the request, so no delta was written (change 0377); confirm it with \`doctrina change delta ${id} ${matches[0].id} …\`, or name a new one`));
    console.log("");
    console.log(c.bold("In short:") + ` read the context (${c.cyan(`doctrina context --for ${qarg(effPrompt)} --concat`)}) · write the delta with ${c.cyan(`doctrina change delta ${id} ${scaffolded?.capability ?? "<capability>"} …`)} ·`);
    console.log(`write the tasks as cards (${c.cyan(`doctrina change fill ${id} --what "…" --task "…"`)}) · hand each to an executor (${c.cyan(`doctrina change card ${id}`)}) ·`);
    console.log(`${c.cyan(`doctrina close ${id}`)} once every task is ticked.`);
    console.log(c.gray(`The full playbook: doctrina work --resume ${id}`));
  } else if (consolidate) {
    printConsolidatePlaybook(projectRoot, { id, capability: consolidate });
  } else if (chore) {
    printChorePlaybook(projectRoot, { id, prompt: effPrompt });
  } else {
    printPlaybook(projectRoot, {
      id, prompt: effPrompt, pinned, matches, capability, clarity, scaffolded,
      fromDiff, diffMatches: fromDiff ? [] : diffMatches,
    });
  }
  // The sentence the human needs (change 0214). A field review: the change
  // existed only in the terminal, so the person asking saw code appear with
  // no Doctrina trace — and later asked for "the doctrina work" of work
  // already closed. The agent repeats this line; the CLI writes it.
  // A high-risk capability (change 0376): the approval is said with the
  // playbook, not discovered at the close.
  const risky = highRiskOf(projectRoot, path.join(projectRoot, ".doctrina", "changes", id));
  const approvalAtTop = !(forDelivery && !consolidate && !chore) && !consolidate && !chore;
  if (risky.length > 0 && !approvalAtTop) {
    console.log("");
    console.log(c.yellow("approval: ") + `${risky.join(", ")} ${risky.length === 1 ? "is" : "are"} Risk: high — write the plan (delta, task cards), then STOP before implementing: a person reads it and runs \`doctrina change approve ${id}\` in a terminal; the tick and the close refuse until then.`);
  }
  console.log("");
  console.log(c.bold("Tell the human: ") + `opened change ${id} — "${title}" (.doctrina/changes/${id}/)` + (risky.length ? " — it needs your approval of the plan before it is implemented" : ""));
  return 0;
}

// Write the change's spec delta from the template with **Operation:**
// prefilled — MODIFIED when the target spec exists, ADDED when it does not.
//
// A GUESS (the ranked winner rather than a pinned capability) can only ever
// be MODIFIED: the ranker scores existing specs, so it cannot name one that
// is not there. It carries a comment saying it is a guess and how to correct
// it, because the whole trade this makes is that a wrong file the agent can
// see beats a missing file nothing reports.
//
// Returns what was written, or null when the file already exists.
function scaffoldDelta(projectRoot, { id, capability, guess = /** @type {any} */ (null), runnerUp = /** @type {any} */ (null) }) {
  const deltaPath = path.join(projectRoot, ".doctrina", "changes", id, "specs", capability, "delta.md");
  if (exists(deltaPath)) return null;
  const tpl = read(path.join(locateTemplatesDir(), "change", "spec-delta.md.template"));
  const op = isFile(path.join(projectRoot, ".doctrina", "specs", capability, "spec.md")) ? "MODIFIED" : "ADDED";
  let body = substitute(tpl, { CAPABILITY: capability })
    .replace(/^\*\*Operation:\*\*.*$/m, `**Operation:** ${op}`);
  if (guess) body = body.replace(/(\*\*Target spec on apply:\*\*.*\r?\n)/, `$1\n${guessNote(id, guess, runnerUp)}\n`);
  mkdirp(path.dirname(deltaPath));
  write(deltaPath, body);
  console.log(c.green("created") + ` ${relPath(projectRoot, deltaPath)}` +
    c.gray(guess
      ? ` (Operation: ${op} prefilled — ranked guess, correct it if wrong)`
      : ` (Operation: ${op} prefilled)`));
  return { capability, op, guess: Boolean(guess) };
}

// The words that make a guessed delta self-describing on disk: --resume
// prints nothing it did not write itself, so the file is the only place a
// later session can learn the capability was ranked rather than chosen.
const GUESS_MARK = "RANKED GUESS";

// The mark a guessed delta carries. It names the evidence (the score and the
// runner-up it beat) and the exact correction, so the agent can overrule the
// ranking in one step instead of inheriting it silently.
function guessNote(id, guess, runnerUp) {
  const beat = runnerUp
    ? `beating \`${runnerUp.id}\` (${runnerUp.score})`
    : "the only spec the prompt matched";
  return [
    `<!-- ${GUESS_MARK} — no --capability was given. \`doctrina work\` picked`,
    guess.only
      ? `     \`${guess.id}\` because it is the project's only spec — the prompt shares no term with it.`
      : `     \`${guess.id}\` by deterministic term overlap (score ${guess.score}, ${beat}).`,
    "     It is a hint, never a decision (ADR 0005). If it is the wrong",
    "     capability, delete this folder and write the right one instead:",
    `         rm -r .doctrina/changes/${id}/specs/${guess.id}`,
    `         .doctrina/changes/${id}/specs/<capability>/delta.md`,
    "     If it is right, `doctrina change delta` confirms it: writing the first",
    "     op removes this comment. Do not delete it by hand. -->",
  ].join("\n");
}

// Render the Lane header: the classifier's verdict, how sure it was, the
// signals that decided it, and any operator override. One line, so the
// proposal header stays a header.
function laneRecord(verdict, { forced, chore, fromDiff }) {
  const override = chore ? "chore" : fromDiff ? "backfill" : null;
  if (!verdict) return override ? `${override} (no prompt to classify)` : "";
  const hits = [...new Set(verdict.scores[verdict.lane]?.hits ?? [])].slice(0, 6);
  const detail = hits.length > 0 ? `; signals: ${hits.join(", ")}` : "";
  // "uncertain" read as something to resolve (change 0292): it is the
  // classifier's record, kept for calibration — nothing gates on it.
  // An unsure verdict records only its signals (field report P3: "uncertain
  // — a record, nothing to act on" read as noise on a capability with eight
  // specs). Nothing gates on the word; the signals are what calibration reads.
  let line = verdict.confident ? `${verdict.lane} (confident${detail})` : `${verdict.lane}${detail ? ` (${detail.slice(2)})` : ""}`;
  // The operator disagreed with the classifier, or overrode its hold. That is
  // the row calibration actually needs: recording only the agreements would
  // make the set exactly the one that needs no calibrating.
  // The lane the change was opened in comes first (change 0407): "product
  // (confident…) — opened as chore" read as a contradiction, and every
  // reader of the header's first word (the dossier, the cost ledger, the
  // lane mix) counted the chore as product.
  if (override) return `${override} — the classifier read ${line}`;
  if (forced && verdict.lane === "runtime") line += " — opened anyway (--force)";
  return line;
}

// The delivery a `--delivery` names, from this repository's workspace: it
// must exist, and this repository must be one of the projects it was routed to.
function resolveDeliveryFor(projectRoot, ref) {
  const found = findWorkspace(projectRoot);
  if (!found) {
    return { error: "--delivery needs a workspace, and this repository belongs to none", hint: "register it: `doctrina workspace add <path>` from the workspace", code: EXIT.PRECONDITION };
  }
  const id = resolveDeliveryId(found.dir, ref);
  if (!id) return { error: `no delivery "${ref ?? ""}" in the workspace at ${found.dir}`, hint: "`doctrina delivery list` from the workspace", code: EXIT.USAGE };
  const ws = readWorkspace(found.dir);
  const project = projectAt(ws, projectRoot);
  const d = readDelivery(found.dir, id);
  if (!project || !d.projects.includes(project.name)) {
    return {
      error: `delivery ${id} is not routed to ${project ? project.name : "this repository"} (routed: ${d.projects.join(", ") || "none"})`,
      hint: `route it first, from the workspace: \`doctrina delivery route ${id} ${[...d.projects, project?.name ?? "<name>"].join(",")}\``,
      code: EXIT.PRECONDITION,
    };
  }
  return { id, story: sectionText(d.text, "Story") ?? "" };
}

function writeLane(projectRoot, id, verdict, opts) {
  const line = laneRecord(verdict, opts);
  if (!line) return;
  const proposalPath = path.join(projectRoot, ".doctrina", "changes", id, "proposal.md");
  if (!isFile(proposalPath)) return;
  const text = read(proposalPath);
  // CRLF-safe: a scaffolded proposal may be CRLF, and a `.*$` pattern
  // silently matches nothing against one — the `check-the-line-ending-before-patching`
  // skill exists for exactly this mistake.
  const updated = text.replace(/^(-[ \t]+\*\*Lane:\*\*)[^\r\n]*/m, `$1 ${line}`);
  if (updated !== text) write(proposalPath, updated, { force: true });
}

// Next sequential NNNN across open changes and the archive, so work-driven
// ids stay ordered no matter how earlier changes were named.
// Open (non-archived) changes from the index — the set `work --resume` and
// the thin-prompt guard offer to continue.
function openChanges(projectRoot) {
  try {
    return idx.load(projectRoot).artifacts?.changes ?? [];
  } catch {
    return [];
  }
}

// A deterministic stoplist of "carry on" prompts (en + pt). Folded and
// stripped to letters so "go on" / "keep going" / "continuação" all match.
// Not language understanding — just the words that mean "resume", which is
// exactly when slugging the prompt produces a junk change (G1).
const RESUME_WORDS = new Set([
  "continue", "continua", "continuar", "continuacao", "continuemos", "continuando",
  "prossiga", "prosseguir", "prossegue", "proceed", "resume", "resumir",
  "retomar", "retoma", "segue", "seguir", "go", "goon", "next", "keepgoing",
  "vamos", "more", "mais",
]);

function isResumeIntent(prompt) {
  return RESUME_WORDS.has(fold(prompt).replace(/[^a-z0-9]+/g, ""));
}

function printResumeSuggestion(open) {
  console.log(c.yellow(`open change${open.length === 1 ? "" : "s"} detected`) +
    " — did you mean to continue one of these?");
  console.log("");
  for (const ch of open) {
    console.log(`    ${c.cyan(ch.id)}  ${c.gray((ch.title ?? "").slice(0, 60))}  ${c.gray(`[${ch.status ?? "open"}]`)}`);
  }
  console.log("");
  console.log("Resume the existing change (reprints its playbook):");
  console.log(`    ${c.cyan(`doctrina work --resume ${open[0].id}`)}`);
  console.log("Or open a new change anyway:");
  console.log(`    ${c.cyan(`doctrina work "<prompt>" --force`)}`);
}

// Reprint the work playbook for an already-open change, ranking capabilities
// from its recorded title (the original prompt). Creates nothing.
function resumeChange(projectRoot, resumeId, delivery = null) {
  const open = openChanges(projectRoot);
  if (!resumeId || resumeId === true) {
    console.error(c.red("error:") + " --resume needs a change id");
    if (open.length) console.error(c.gray("open: ") + open.map((ch) => ch.id).join(", "));
    return 2;
  }
  const refused = refuseChangeRef(resumeId);
  if (refused !== null) return refused;
  const entry = open.find((ch) => ch.id === resumeId);
  if (!entry && !isDir(path.join(projectRoot, ".doctrina", "changes", resumeId))) {
    console.error(c.red("error:") + ` no open change "${resumeId}"`);
    if (open.length) console.error(c.gray("open: ") + open.map((ch) => ch.id).join(", "));
    return 1;
  }
  // --resume <id> --delivery <id> (change 0226): a change opened before its
  // delivery existed — or without the flag — joins it, so the delivery's
  // status and check see it. A change already in another delivery is not
  // moved silently.
  if (delivery) {
    const proposalPath = path.join(projectRoot, ".doctrina", "changes", resumeId, "proposal.md");
    const text = isFile(proposalPath) ? read(proposalPath) : "";
    const current = (listHeader(text, "Delivery") ?? "").trim();
    if (current && current !== delivery) {
      console.error(c.red("error:") + ` ${resumeId} already belongs to delivery ${current}`);
      return EXIT.PRECONDITION;
    }
    if (!current) {
      const stamped = text.replace(/^(-[ \t]+\*\*Lane:\*\*[^\r\n]*)/m, `$1\n- **Delivery:** ${delivery}`);
      const updated = stamped !== text ? stamped : text.replace(/^(-[ \t]+\*\*Status:\*\*[^\r\n]*)/m, `$1\n- **Delivery:** ${delivery}`);
      write(proposalPath, withEol(updated, eolOf(text)), { force: true });
      console.log(c.green("joined") + ` ${resumeId} to delivery ${delivery}`);
    }
  }
  const prompt = entry?.title ?? resumeId;
  const matches = rankCapabilities(projectRoot, prompt);
  const capability = matches[0]?.id ?? null;
  const clarity = assessBrief(prompt, { kind: "prompt" });
  // --resume creates nothing, but it must not tell the agent to write a delta
  // the first run already scaffolded (pinned or guessed): it reads the folder.
  const deltaPath = capability
    ? path.join(projectRoot, ".doctrina", "changes", resumeId, "specs", capability, "delta.md")
    : null;
  const existing = deltaPath && isFile(deltaPath)
    ? { capability, op: null, guess: read(deltaPath).includes(GUESS_MARK) }
    : null;
  console.log(c.bold(`Resuming change ${resumeId}`) + c.gray(" — agent-executed (ADR 0005)."));
  console.log("");
  printPlaybook(projectRoot, { id: resumeId, prompt, pinned: null, matches, capability, clarity, scaffolded: existing });
  return 0;
}

// ASCII-folded kebab-case of the prompt ("Faça o login" -> "faca-o-login").
// Over-long slugs are cut at a WORD boundary, not mid-token — a 900-char
// prompt used to produce folder names ending in a half word ("...-scoped-c"),
// which then leaks into every path, ledger line, and archive name.
export function slugify(text) {
  let slug = text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length > 48) {
    const cut = slug.slice(0, 49); // one past the cap: a "-" here means 48 ends a word
    const boundary = cut.lastIndexOf("-");
    slug = (boundary > 0 ? cut.slice(0, boundary) : cut.slice(0, 48)).replace(/-+$/g, "");
  }
  return slug.length > 0 ? slug : "task";
}

// A chore is a spec-less change (review F9): the playbook drops the spec-delta
// steps and goes straight to implement → verify → archive → validate, so the
// agent is not prompted to invent a delta for infra/docs/build work.
// Both playbooks are rendered from templates (lib/playbook.js), resolved
// project-over-bundled like every other scaffold. What stays here is the only
// part that is not prose: computing the variable blocks. Each is PRE-RENDERED
// into a token, so `substitute` stays a plain string map and the template
// stays a document rather than a language with conditionals in it.
// The consolidation playbook: the spec's shape, measured, then the steps.
// Measuring is the CLI's part; deciding which requirement is redundant is
// the agent's (ADR 0005).
function printConsolidatePlaybook(projectRoot, { id, capability }) {
  const text = read(path.join(projectRoot, ".doctrina", "specs", capability, "spec.md"));
  const shape = specShape(text);
  const sections = Object.entries(shape.sections).map(([k, n]) => `${k} ${n}`).join(" · ");
  printPlaybookTemplate(projectRoot, "consolidate", {
    CHANGE_ID: id,
    CAPABILITY: capability,
    SHAPE: `${shape.lines} lines · ${shape.requirements} requirements (${sections || "none"}) · ` +
      `${shape.criteria} acceptance criteria`,
  });
}

function printChorePlaybook(projectRoot, { id, prompt }) {
  printPlaybookTemplate(projectRoot, "chore", { CHANGE_ID: id, PROMPT: prompt });
}

function printPlaybook(projectRoot, { id, prompt, pinned, matches, capability, clarity, scaffolded = /** @type {any} */ (null), fromDiff = false, diffMatches = /** @type {any[]} */ ([]) }) {
  printPlaybookTemplate(projectRoot, "work", {
    TITLE: fromDiff ? "Backfill playbook" : "Work playbook",
    CHANGE_ID: id,
    PROMPT: prompt,
    CAPABILITY: capability ?? "<capability>",
    // Step 1 reads the capability the CLI can name (change 0400): a ranked
    // one the request never names sent two agents to read `carrinho` for a
    // new capability. Unnamed, the pack is cut by the task alone.
    CONTEXT_CAP: contextCapability({ pinned, matches, capability, scaffolded }),
    // A high-risk capability's approval, said before the steps (change
    // 0400): at the playbook's foot, three agents read it after step 5 told
    // them to implement.
    APPROVAL: approvalLine(projectRoot, id),
    // The read pack already cut to the task (change 0217): `--for` is what
    // slices the spec, and an agent copying a step should copy the cut.
    FOR: qarg(forQuery(prompt)),
    FROM_DIFF_NOTE: fromDiff
      ? c.gray("Code-first: write the spec that describes what the working tree already does.")
      : "",
    // Clarification gate (review Topic A): a thin prompt is the moment to ask
    // the user, not to invent a spec. Advisory — the change is still
    // scaffolded (it is a draft), but the agent is told to resolve the gaps
    // first. The leading blank line belongs to the block, so an absent
    // warning leaves no gap behind.
    THIN_WARNING: clarity?.thin && !fromDiff
      ? ["", c.yellow("⚠ thin prompt — clarify with the user before writing spec deltas:"),
         ...clarity.reasons.map((r) => `    - ${r}`)].join("\n")
      : "",
    CAPABILITY_BLOCK: capabilityBlock(projectRoot, { id, pinned, matches, fromDiff }),
    // Extra signal (review F10): even for a prompt-driven change, show which
    // capabilities the working tree touched — often the truer hint.
    DIFF_MATCHES: !fromDiff && diffMatches.length > 0
      ? c.gray("Also touched by your working tree: ") + diffMatches.map((m) => c.cyan(m.id)).join(", ")
      : "",
    STEP3_INTRO: scaffolded
      ? "3. A delta is already scaffolded (Operation prefilled) at\n" +
        `   .doctrina/changes/${id}/specs/${scaffolded.capability}/delta.md — fill its body.\n` +
        (scaffolded.guess
          // Coloured per line: a span left open across a newline survives a
          // terminal but not every pager the output gets piped into.
          ? c.yellow("   It was RANKED, not pinned — confirm the capability first; the file") + "\n" +
            c.yellow("   says how to correct it if the ranking got it wrong.") + "\n"
          : "") +
        "   One more delta per additional affected capability."
      : "3. Write one delta per affected capability at\n" +
        `   .doctrina/changes/${id}/specs/<capability>/delta.md.`,
    FROM_DIFF_DELTA_NOTE: fromDiff
      ? [c.gray("   --from-diff: the code already exists — describe its CURRENT behaviour, and"),
         c.gray("   mark each criterion [unverified] until a test proves it (don't assume the"),
         c.gray("   diff is tested). The changed files are listed in the proposal's ## Why.")].join("\n")
      : "",
  });
}

// The capability step 1 reads (change 0400): one the person pinned, the
// delta was scaffolded for, or the request names — never a ranked guess the
// request does not name, which pointed an agent at the wrong spec.
function contextCapability({ pinned, matches, capability, scaffolded }) {
  const named = pinned ?? scaffolded?.capability
    ?? (matches.some((m) => /** @type {any} */ (m).named || /** @type {any} */ (m).only) ? capability : null);
  return named ? `${named} ` : "";
}

// The approval a high-risk capability waits for, as the playbook's first
// instruction (change 0400), or nothing.
function approvalLine(projectRoot, id) {
  const risky = highRiskOf(projectRoot, path.join(projectRoot, ".doctrina", "changes", id));
  if (risky.length === 0) return "";
  return "\n" + c.yellow("approval first: ") + `${risky.join(", ")} ${risky.length === 1 ? "is" : "are"} Risk: high — do steps 1–4 (the plan: context, delta, task cards), then STOP before step 5: a person reads the plan and runs \`doctrina change approve ${id}\` in a terminal; the tick and the close refuse until then.`;
}

// The prompt as a `context --for` argument: one line, no double quotes, short
// enough to read — the slicer only needs its content words.
export function forQuery(prompt) {
  // Quoted for the shell by the caller, never stripped (change 0389): taking
  // `$` out (change 0235) made "R$ 2,00" read "R 2,00". `qarg` single-quotes
  // a value with `$`, a backtick or a quote, where nothing runs.
  const flat = String(prompt ?? "").replace(/\s+/g, " ").trim();
  return flat.length > 80 ? flat.slice(0, 80).replace(/\s+\S*$/, "") : flat;
}

// Which capability the change is about, as far as the CLI can tell: pinned by
// the operator, ranked by term overlap, or nothing — a hint in every case,
// never a decision (ADR 0005).
function capabilityBlock(projectRoot, { id = "<id>", pinned, matches, fromDiff }) {
  if (pinned) {
    const hasSpec = isFile(path.join(projectRoot, ".doctrina", "specs", pinned, "spec.md"));
    return `Capability (pinned): ${c.cyan(pinned)}` +
      (hasSpec ? "" : c.yellow(" — no spec yet; create it in step 2"));
  }
  if (matches.length > 0) {
    const how = fromDiff ? "touched by your working tree" : "deterministic term match";
    if (matches.length === 1 && /** @type {any} */ (matches[0]).only) {
      return `Likely capability: ${c.cyan(matches[0].id)} ${c.gray("— the project's only spec, guessed though the prompt shares no term with it; a new capability instead: --capability <name>")}`;
    }
    const lines = [`Likely capabilities (${how} — a hint, not a decision):`,
      ...matches.map((m) => `    ${c.cyan(m.id.padEnd(20))} score ${String(m.score).padStart(3)}   ${c.gray(m.path)}`),
    ];
    // Shared words, not the capability's name (change 0377): no delta was
    // written for it, and the likelier reading is a new capability.
    if (!fromDiff && !matches.some((m) => /** @type {any} */ (m).named)) {
      lines.push(c.yellow("    none of these is named in the request — no delta was written for it.") +
        c.gray(` If the request is a new capability: \`doctrina change delta ${id} <new-name> …\` writes its spec inside this change (not \`spec new\`); if it is one of these: \`doctrina change delta ${id} <capability> …\`.`));
    }
    return lines.join("\n");
  }
  return c.gray(fromDiff
    ? "No existing spec matches the changed files — likely a new capability."
    : "No existing spec matches the prompt — likely a new capability.");
}

export const help = `
Usage: doctrina work "<prompt>" [--capability <cap>] [--id <id>] [--force]

Turn a brief prompt into a scaffolded change plus the work playbook the
host AI agent executes (see ADR 0005). The CLI derives a sequential
change id (NNNN-<slug>) from the prompt, opens the change folder,
records the prompt under the proposal's "## Why", ranks existing specs
by term overlap as a capability hint, flags a thin/under-specified prompt
so you clarify before writing deltas (advisory), and prints the steps:
context, spec delta, tasks, implement, then \`doctrina change check <id>\`
to preview the close and \`doctrina close <id>\` to finish, which runs the
whole closing sequence in one pass. No natural-language interpretation
happens in the CLI.

The change's spec delta is scaffolded with **Operation:** prefilled
whenever the CLI can name the capability: from --capability, or from the
ranking when the winner leads the runner-up by a whole matched term. A
ranked delta is always MODIFIED and says in the file that it is a guess,
with the command that corrects it. Below that margin nothing is written.

When the prompt is a bare "continue"/"prossiga"/"next" and a change is
already open, work suggests resuming it instead of opening a junk change
named after that word (review G1). Use --resume to do so directly.

Options:
  --what "<text>"      Write the proposal's What as the change opens (with
                       --scope and --task, the same as \`change fill\`):
                       --task "<task> | Files: <paths> | Verify: <command>",
                       repeatable — so the change is never left hollow
  --title "<short>"    Short display title: drives the slug and the proposal
                       H1; the full prompt still lands under ## Why
  --capability <cap>   Pin the capability instead of ranking matches, and
                       drop the guess comment from the scaffolded delta
  --quiet              Register the change and print one line — no playbook
                       (backlog entry; reprint later with --resume <id>)
  --id <id>            Override the derived change id
  --resume <id>        Reprint the playbook for an open change; create nothing
  --delivery <id>      Stamp the change with the workspace delivery it is part
                       of (ADR 0030) and print the short playbook (the
                       delivery's gave the orchestration; --resume prints
                       the whole); with --resume, join an open change to it
  --from-diff          Backfill: scaffold from the working-tree changes (no
                       prompt needed) and print a code-first playbook (F8)
  --consolidate <cap>  Open a change that consolidates <cap>'s spec — merge
                       what says the same thing, remove what was superseded
                       (remove-requirement / remove-criterion) — with its own
                       playbook; no prompt needed, no behaviour changes
  --chore, --no-spec   Open a spec-less chore change (infra/docs/build) with a
                       playbook that skips the spec-delta steps (F9)
  --design             Also scaffold design.md, for a change with non-trivial
                       choices (opt-in, as with \`change new --design\`)
  --force              Open a new change even when one is open, overwrite an
                       existing change folder, and proceed past the lane hold
                       below

A request that mostly repeats a change already open, or archived in the
last 14 days, is HELD the same way (exit 3), naming it: the same work is
resumed, or reported as done where it is archived; --force opens it anyway.

TRACKS. How much ceremony a request earns is decided by what it changes,
not by the size of the diff:

  direct   nothing a spec says — a typo, a comment, formatting, a fix that
           makes the code do what the spec already says
           edit · doctrina verify · commit (no change is opened)
  chore    the build, the tooling or the docs, worth a record — no spec
           changes: doctrina work --chore "<request>"
  change   behaviour — a sentence in a spec becomes false, or one is
           missing: doctrina work "<request>"

A prompt whose words can only mean a direct edit (a typo, whitespace, a
stale comment, dead code) opens nothing: work prints the tracks and exits
0. --force opens the change anyway, --chore records it, and naming
--capability, --delivery or --id skips the reading.

A prompt that reads as a RUNTIME problem — a workflow, an env value, a run
that executed nothing — is HELD before anything is scaffolded, and pointed
at \`doctrina triage\` instead (exit 3: a precondition, not a bad prompt).
The classifier is deterministic term matching and can be wrong; --force
opens the change anyway, and --chore is the lane for wiring the spec
already covers.
`;
