// @ts-check
import path from "node:path";
import process from "node:process";
import { exists } from "../lib/fs-ops.js";
import { flagBool, flagString } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { EXIT, notADoctrinaProject } from "../lib/exit-codes.js";
import { emitJson } from "../lib/json-out.js";
import { guardConfig, hookDecision, inZone, readGuardLog, runSecretHook, scanFiles, scanTargets, scanText } from "../lib/secret-guard.js";

// Secrets, personal data and protected zones (change 0349). `scan` is the
// gate `verify --init` seeds; `hook` answers an agent's next tool call,
// written into the claude and cursor adapters' settings; `check` asks about
// one path.

export const flags = { boolean: ["strict", "stdin", "write", "json"], string: ["text", "agent"] };

const SUBCOMMANDS = ["scan", "check", "hook", "log"];

/** `guard log --json` builds its own payload; the other subcommands are captured. */
export const jsonNative = (/** @type {string[]} */ args) => args[0] === "log";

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
  if (secrets > 0) console.log(c.gray("hint: ") + "move the value to an environment variable or a secret store, and rotate it if it was ever committed or shown; a placeholder that only looks like a key goes under guard.allow in .doctrina/config.json");
  return fail ? 1 : 0;
}

export const help = `
Usage: doctrina guard <scan|check|hook|log> [options]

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
             "mode": "strict", "outbound": ["<command prefix>"] }

Options:
  --strict           With scan, warnings fail too
  --text "<text>"    With scan, scan this text instead of files
  --stdin            With scan, scan stdin instead of files
  --write            With check, ask about a write instead of a read
  --json             With log, the entries as JSON
  --agent <name>     With hook, claude (default) or cursor
`;
