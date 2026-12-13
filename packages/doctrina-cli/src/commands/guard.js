// @ts-check
import path from "node:path";
import process from "node:process";
import { flagAll, flagBool, flagString } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { EXIT, notADoctrinaProject } from "../lib/exit-codes.js";
import { emitJson } from "../lib/json-out.js";
import { guardConfig, hookDecision, inZone, readGuardLog, runSecretHook, scanFiles, scanTargets, scanText } from "../lib/secret-guard.js";
import { fixtureData, profileData } from "../lib/data-packs.js";
import { fixtureSeed, sealFixture } from "../lib/fixture-seal.js";
import { isInteractive } from "../lib/prompt.js";
import { exists, isFile, read, write } from "../lib/fs-ops.js";

// Secrets, personal data and protected zones (change 0349). `scan` is the
// gate `verify --init` seeds; `hook` answers an agent's next tool call,
// written into the claude and cursor adapters' settings; `check` asks about
// one path.

export const flags = { boolean: ["strict", "stdin", "write", "json", "force", "no-header", "trust"], string: ["text", "agent", "out", "keep"] };

const SUBCOMMANDS = ["scan", "check", "hook", "log", "profile", "fixture"];

/** `guard log --json` and `guard profile --json` build their own payload; the other subcommands are captured. */
export const jsonNative = (/** @type {string[]} */ args) => args[0] === "log" || args[0] === "profile";

export async function run(positional, flags) {
  const sub = positional[0];
  if (sub === "hook") return runSecretHook(flagString(flags, "agent") ?? "claude");
  const projectRoot = process.cwd();
  if (!SUBCOMMANDS.includes(sub ?? "")) {
    console.error(c.red("error:") + ` guard needs a subcommand: ${SUBCOMMANDS.join(", ")}`);
    return EXIT.USAGE;
  }
  if (!exists(path.join(projectRoot, ".doctrina"))) throw notADoctrinaProject();
  const cfg = guardConfig(projectRoot);
  if (cfg.errors.length > 0) {
    for (const e of cfg.errors) console.error(c.red("error:") + ` ${e}`);
    return EXIT.USAGE;
  }
  if (sub === "check") {
    const target = positional[1];
    if (!target) {
      console.error(c.red("error:") + " guard check needs a path");
      return EXIT.USAGE;
    }
    const d = hookDecision(projectRoot, { tool_name: flagBool(flags, "write", false) ? "Write" : "Read", tool_input: { file_path: target } });
    if (d.allow) {
      console.log(c.green("ok") + ` ${target} is not a protected zone`);
      return 0;
    }
    console.log((d.decision === "ask" ? c.yellow("ask ") : c.red("zone")) + ` ${d.reason}`);
    return 1;
  }
  // A data file's fields and the personal data they hold, and its synthetic
  // copy (change 0373) — never a value printed.
  if (sub === "profile" || sub === "fixture") {
    const target = positional[1];
    if (!target || !isFile(path.resolve(projectRoot, target))) {
      console.error(c.red("error:") + ` guard ${sub} needs a data file${target ? ` — ${target} is not a file` : ""}`);
      return EXIT.USAGE;
    }
    const text = read(path.resolve(projectRoot, target));
    if (sub === "profile") {
      const prof = profileData(target, text, cfg.packs, { header: !flagBool(flags, "no-header", false) });
      if (flagBool(flags, "json", false)) {
        emitJson("guard profile", { file: target, packs: cfg.packs, ...prof });
        return 0;
      }
      console.log(c.bold(`Profile — ${target}`) + c.gray(` · ${prof.rows} record${prof.rows === 1 ? "" : "s"} · packs: ${cfg.packs.length ? cfg.packs.join(", ") : "none (e-mail only; add guard.packs)"}`));
      for (const f of prof.fields) {
        const kinds = Object.entries(f.kinds).map(([k, n]) => `${k} ×${n}`).join(", ");
        const label = kinds ? "personal" : f.type === "text" ? "unclassified" : f.type;
        console.log(`  ${(kinds || f.type === "text" ? c.yellow : c.gray)(label.padEnd(12))}  ${f.field}${kinds ? c.gray(` — ${kinds} in ${f.values} value${f.values === 1 ? "" : "s"}`) : ""}`);
      }
      console.log("");
      console.log(prof.personal.length
        ? c.yellow("!") + ` ${prof.personal.length} field${prof.personal.length === 1 ? "" : "s"} hold personal data — work from \`doctrina guard fixture ${target}\`, and name the file under guard.data so the agent hook asks before reading it`
        : c.green("ok") + " no personal data found by the configured detectors");
      if (prof.unclassified.length > 0) {
        console.log(c.yellow("!") + ` ${prof.unclassified.length === 1 ? "1 field is" : `${prof.unclassified.length} fields are`} free text no detector recognises (${prof.unclassified.join(", ")}) — a name or an address reads the same as a status: treat as personal until a person has looked`);
      }
      return 0;
    }
    // A copy this checkout did not write — committed by a teammate, or edited
    // since — is a data file until a person says otherwise (change 0393).
    if (flagBool(flags, "trust", false)) {
      if (!isInteractive()) {
        console.error(c.red("error:") + " guard fixture --trust records a person's word that a file holds no real data, and runs only in an interactive terminal — nothing was recorded");
        return EXIT.PRECONDITION;
      }
      if (!sealFixture(projectRoot, text)) {
        console.error(c.red("error:") + " there is no git directory here to record it in");
        return EXIT.PRECONDITION;
      }
      console.log(c.green("trusted ") + `${target} as it is now — the agent hook lets it be read; an edit makes it a data file again`);
      return 0;
    }
    const ext = path.extname(target);
    const out = flagString(flags, "out") ?? `${target.slice(0, target.length - ext.length)}.fixture${ext}`;
    const outAbs = path.resolve(projectRoot, out);
    if (isFile(outAbs) && !flagBool(flags, "force", false)) {
      console.error(c.red("error:") + ` ${out} exists — pass --force to replace it, or --out <path>`);
      return EXIT.USAGE;
    }
    const keep = flagAll(flags, "keep").flatMap((k) => k.split(",")).map((k) => k.trim()).filter(Boolean);
    const { seed, kept: seedKept } = fixtureSeed(projectRoot);
    const fx = fixtureData(target, text, cfg.packs, { keep, seed, header: !flagBool(flags, "no-header", false) });
    if (fx.unknownKeep.length > 0) {
      console.error(c.red("error:") + ` --keep names ${fx.unknownKeep.join(", ")}, which ${target} has no field for — nothing was written`);
      console.error(c.gray("hint: ") + `its fields: ${fx.fields.join(", ")}`);
      return EXIT.USAGE;
    }
    write(outAbs, fx.text, { force: true });
    sealFixture(projectRoot, fx.text);
    const counts = Object.entries(fx.replaced).map(([k, n]) => `${k} ×${n}`).join(", ");
    console.log(c.green("wrote") + ` ${out} — ${counts || "no value to replace"}`);
    console.log(c.gray(fx.kept.length > 0
      ? `kept as they are: ${fx.kept.join(", ")} (--keep; recognised personal data in them is replaced all the same)`
      : "every value was replaced; keep the fields that identify nobody with --keep <field,field>"));
    if (fx.header) console.log(c.gray(`the first row was read as field names and is in the copy: ${fx.header.join(", ")} (--no-header when it is a record)`));
    console.log(c.gray("Recognised data keeps its format and passes its checks (CPF and CNPJ check digits); text becomes a label, a number and a date another of the same shape. " +
      (seedKept ? "The same value becomes the same fake in this checkout, so joins across files hold." : "There is no git directory to keep the seed in, so another run gives other fakes.")));
    return 0;
  }
  // The hook's record of what it refused or put to the person (change
  // 0357): kind and zone, never a value.
  if (sub === "log") {
    const entries = readGuardLog(projectRoot);
    if (flagBool(flags, "json", false)) {
      emitJson("guard log", { entries });
      return 0;
    }
    if (entries.length === 0) {
      console.log(c.gray("no decisions logged — the hook has denied nothing here, or this checkout has no git directory"));
      return 0;
    }
    for (const e of entries.slice(-50)) {
      const label = e.decision === "ask" ? c.yellow("ask ") : c.red("deny");
      console.log(`${c.gray(e.at.replace("T", " ").slice(0, 19))}  ${label}  ${String(e.agent ?? "").padEnd(6)} ${String(e.tool ?? "").padEnd(10)} ${e.kind}${e.zone ? ` ${e.zone}` : ""}`);
    }
    const denies = entries.filter((e) => e.decision === "deny").length;
    console.log(c.gray(`${entries.length} decision${entries.length === 1 ? "" : "s"} logged (${denies} denied, ${entries.length - denies} put to the person)${entries.length > 50 ? "; the last 50 shown" : ""}`));
    return 0;
  }

  // scan
  const strict = flagBool(flags, "strict", false);
  const textFlag = flagString(flags, "text");
  let results;
  let scanned;
  if (textFlag !== undefined || flagBool(flags, "stdin", false)) {
    let text = textFlag ?? "";
    if (textFlag === undefined) for await (const chunk of process.stdin) text += chunk;
    results = [{ file: "<text>", findings: scanText(text, cfg) }].filter((r) => r.findings.length);
    scanned = 1;
  } else {
    const files = scanTargets(projectRoot, positional.slice(1));
    scanned = files.length;
    results = scanFiles(projectRoot, files, cfg);
  }
  let secrets = 0;
  let warnings = 0;
  for (const r of results) {
    for (const f of r.findings) {
      if (f.kind === "secret") secrets++;
      else warnings++;
      const label = f.kind === "secret" ? c.red("secret") : c.yellow(f.kind.padEnd(6));
      console.log(`${label}  ${r.file}:${f.line}  ${f.id}  ${f.excerpt}`);
    }
  }
  const zoned = results.filter((r) => r.file !== "<text>" && inZone(r.file, cfg)).length;
  const fail = secrets > 0 || (strict && warnings > 0);
  console.log("");
  console.log((fail ? c.red("fail") : c.green("ok")) + ` ${scanned} file${scanned === 1 ? "" : "s"} scanned — ${secrets} secret${secrets === 1 ? "" : "s"}, ${warnings} warning${warnings === 1 ? "" : "s"}${zoned ? `, ${zoned} in a protected zone` : ""}`);
  if (secrets > 0) console.log(c.gray("hint: ") + "move the value to an environment variable or a secret store, and rotate it if it was ever committed or shown; a test's fake value is not a finding when it says so — put EXAMPLE, FAKE, DUMMY, PLACEHOLDER or CHANGEME in it (\"sk_live_EXAMPLE…\", \"chave-FAKE\") — and a file of fixtures goes under guard.allow in .doctrina/config.json");
  return fail ? 1 : 0;
}

export const help = `
Usage: doctrina guard <scan|check|hook|log|profile|fixture> [options]

Secrets, personal data and protected zones — in the files a commit would
carry, in a text, for a path, and for an agent's next tool call.

  scan [<path>...]   Scan files (default: every tracked and unignored file —
                     a git-ignored .env is not something a commit carries)
                     for secrets (error, exit 1) and for e-mail addresses
                     and home paths with a user name (warning). Excerpts
                     show the public prefix of a token format and the
                     length, never a character of the secret. A value that
                     is plainly a placeholder (AKIA0000…, …EXAMPLE) is not
                     a finding. --text "<text>" or --stdin scans a text.
                     \`verify --init\` seeds this as the "secrets" check.
  check <path>       Exit 1 when the path is a protected zone (--write: ask
                     about a write).
  profile <file>     Which fields of a data file (CSV, TSV, JSON, JSONL,
                     text) hold which kind of personal data, with counts,
                     and which are free text no detector recognises — never
                     a value. --json for the report.
  fixture <file>     Write a synthetic copy (<name>.fixture<ext>, or --out
                     <path>; --force replaces it): EVERY value is replaced
                     by a fake of its type — recognised data by one that
                     passes the same checks — except in the fields named
                     with --keep. In this checkout the same value always
                     gives the same fake.
  hook               Read an agent's PreToolUse payload on stdin and answer
                     in its format (--agent claude|cursor). Denies reading,
                     writing or naming in a command a protected zone, and an
                     edit or command that carries a secret; asks the person
                     before a write to the files that configure the guard
                     and the gates (the agents' hook settings,
                     .doctrina/config.json, .doctrina/verify.json, git
                     hooks). The claude and cursor adapters write it into
                     the agent's settings. A push, a pull request, a release
                     or a publish (and the project's guard.outbound
                     commands) is put to the person unless no change is
                     open and verify passed on the code as it is. With
                     guard.mode "strict", a
                     payload it cannot read is denied, not allowed.
  log                The hook's record of what it denied or asked, kept in
                     the git directory: time, agent, tool, kind and zone —
                     never a value (--json).

Protected zones by default: .env and .env.* (not .env.example/.sample),
*.pem, *.key, id_rsa*, id_ed25519*, .npmrc, .netrc in the repository, and
~/.ssh, ~/.aws, ~/.gnupg, ~/.config/gcloud, ~/.docker/config.json,
~/.kube/config outside it.

Config (.doctrina/config.json), every key optional:
  "guard": { "secrets": ["<regex>"], "pii": ["<regex>"], "paths": ["<regex>"],
             "allow": ["<glob never scanned>"], "zones": ["<protected glob>"],
             "mode": "strict", "outbound": ["<command prefix>"],
             "packs": ["br"], "data": ["<glob of files with real records>"] }

Packs (change 0373): "br" adds CPF and CNPJ (only when their check digits
hold), and phones with +55 or an area code in parentheses, to the personal
data scan reports. A file under guard.data holds real records: the hook asks
the person before the agent reads or searches it. The copy fixture wrote is
exempt while its content is unaltered; a name with .fixture. in it is not
enough, and \`guard fixture <copy> --trust\` (a person, in a terminal)
records one written elsewhere.

Options:
  --strict           With scan, warnings fail too
  --text "<text>"    With scan, scan this text instead of files
  --stdin            With scan, scan stdin instead of files
  --write            With check, ask about a write instead of a read
  --json             With log or profile, the report as JSON
  --out <path>       With fixture, where to write the synthetic copy
  --force            With fixture, replace an existing copy
  --keep <fields>    With fixture, fields copied as they are (repeatable, or
                     comma-separated); personal data recognised in them is
                     replaced all the same
  --no-header        With profile or fixture, the first row of a CSV or TSV
                     is data (a first row holding a number, a date or
                     personal data is read as data without it)
  --trust            With fixture, record a copy as synthetic — a person,
                     in an interactive terminal
  --agent <name>     With hook, claude (default) or cursor
`;
