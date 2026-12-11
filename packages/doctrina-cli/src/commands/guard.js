// @ts-check
import path from "node:path";
import process from "node:process";
import { readFileSync } from "node:fs";
import { exists } from "../lib/fs-ops.js";
import { flagBool, flagString } from "../lib/args.js";
import { c } from "../lib/colors.js";
import { suggest } from "../lib/suggest.js";
import { EXIT, notADoctrinaProject } from "../lib/exit-codes.js";
import { guardConfig, hookDecision, hookResponse, scanFiles, scanTargets, scanText } from "../lib/guard.js";

// `doctrina guard` (change 0203): secrets, personal data and protected zones,
// checked in files, in a text, for a path, and for an agent's next tool call.
// The decisions live in lib/guard.js; this file reads input and renders.

const SUBCOMMANDS = ["scan", "check", "hook"];
const AGENTS = ["claude", "cursor"];

export const flags = { boolean: ["json", "stdin", "strict", "write"], string: ["text", "agent"] };

export async function run(positional, flags) {
  const sub = positional[0];
  if (!SUBCOMMANDS.includes(sub)) {
    console.error(c.red("error:") + ` unknown guard subcommand "${sub ?? ""}"`);
    const guess = suggest(sub, SUBCOMMANDS);
    console.error(c.gray("hint: ") + (guess ? `did you mean \`doctrina guard ${guess}\`?` : `available: ${SUBCOMMANDS.join(", ")}`));
    return EXIT.USAGE;
  }
  const projectRoot = process.cwd();
  if (!exists(path.join(projectRoot, ".doctrina"))) throw notADoctrinaProject();
  const cfg = guardConfig(projectRoot);
  if (cfg.errors.length) {
    for (const e of cfg.errors) console.error(c.red("error:") + ` ${e}`);
    return EXIT.USAGE;
  }
  const strict = flagBool(flags, "strict", false);

  if (sub === "scan") {
    // A text instead of files: --text "<text>", or --stdin.
    const given = flagString(flags, "text");
    const stdin = flagBool(flags, "stdin", false);
    if (given !== undefined || stdin) {
      if (positional.length > 1) {
        console.error(c.red("error:") + " guard scan takes paths, or --text / --stdin — not both");
        return EXIT.USAGE;
      }
      const findings = scanText(given !== undefined ? given : readStdin(), cfg);
      return report(findings.length ? [{ file: given !== undefined ? "--text" : "stdin", findings }] : [], 1, strict);
    }
    const files = scanTargets(projectRoot, positional.slice(1));
    const hits = scanFiles(projectRoot, files, cfg);
    return report(hits, files.length, strict);
  }

  if (sub === "check") {
    const target = positional[1];
    if (!target) {
      console.error(c.red("error:") + " guard check requires <path>");
      return EXIT.USAGE;
    }
    const write = flagBool(flags, "write", false);
    const decision = hookDecision(projectRoot, { tool_name: write ? "Write" : "Read", tool_input: { file_path: target } });
    if (decision.allow) {
      console.log(c.green("allow") + ` ${target}` + c.gray(write ? " (write)" : " (read)"));
      return EXIT.OK;
    }
    console.log(c.red("deny") + ` ${target} — ${decision.reason}`);
    return EXIT.GATE;
  }

  // hook: a PreToolUse payload on stdin, the agent's decision format on stdout.
  const agent = flagString(flags, "agent") ?? "claude";
  if (!AGENTS.includes(agent)) {
    console.error(c.red("error:") + ` --agent must be one of ${AGENTS.join(", ")} (got "${agent}")`);
    return EXIT.USAGE;
  }
  let payload;
  try {
    payload = JSON.parse(readStdin() || "{}");
  } catch (e) {
    // Malformed input fails CLOSED: the agent's hook runner reads exit 2 as
    // "block this call", which is safer than letting an unread call through.
    console.error(`doctrina guard: the hook payload is not JSON (${/** @type {Error} */ (e).message})`);
    return EXIT.USAGE;
  }
  const response = hookResponse(agent, hookDecision(projectRoot, payload));
  if (response) process.stdout.write(JSON.stringify(response) + "\n");
  return EXIT.OK;
}

function report(hits, scanned, strict) {
  let secrets = 0;
  let warnings = 0;
  for (const { file, findings } of hits) {
    for (const f of findings) {
      const tag = f.kind === "secret" ? c.red("secret ") : c.yellow(f.kind === "pii" ? "pii    " : "path   ");
      console.log(`${tag} ${file}:${f.line}  ${f.id}  ${c.gray(f.excerpt)}`);
      if (f.kind === "secret") secrets++;
      else warnings++;
    }
  }
  if (hits.length) console.log("");
  const summary = `${scanned} file${scanned === 1 ? "" : "s"} scanned — ${secrets} secret${secrets === 1 ? "" : "s"}, ${warnings} warning${warnings === 1 ? "" : "s"}`;
  if (secrets > 0 || (strict && warnings > 0)) {
    console.log(c.red("fail") + ` ${summary}`);
    if (secrets > 0) console.log(c.gray("hint: ") + "move the value to an environment variable or a secret store, and rotate it if it was ever committed");
    return EXIT.GATE;
  }
  console.log(c.green("ok") + ` ${summary}`);
  return EXIT.OK;
}

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

export const help = `
Usage: doctrina guard <subcommand>

Secrets, personal data and protected zones — in files, in a text, for a
path, and for an agent's next tool call.

Subcommands:
  scan [<path>...]   Scan files (default: every tracked and unignored file)
                     for secrets (error, exit 1) and for e-mail addresses
                     and home paths with a user name (warning). Excerpts
                     are masked. --text "<text>" or --stdin scans a text
                     instead.
  check <path>       Whether an agent may read the path (--write: write it):
                     exit 1 inside a protected zone, or for a write outside
                     the scope of an open change in plan or bounded mode.
  hook               Read an agent's PreToolUse payload on stdin and answer
                     in its format (--agent claude|cursor). Denies: reading
                     or writing a protected zone; a write outside a plan or
                     bounded change's scope; a command outside a bounded
                     change's commands:; an edit or command carrying a
                     secret; and \`doctrina change approve|unblock|waive\`,
                     which are human acts. Install it with
                     \`doctrina hooks install --agent claude|cursor\`.

Config (.doctrina/config.json), every key optional:
  "guard": { "secrets": ["<regex>"], "pii": ["<regex>"], "paths": ["<regex>"],
             "allow": ["<glob never scanned>"], "zones": ["<protected glob>"] }

Options:
  --strict           With scan, warnings fail too
  --text "<text>"    With scan, scan this text instead of files
  --stdin            With scan, scan stdin instead of files
  --write            With check, ask about a write instead of a read
  --agent <name>     With hook, claude (default) or cursor
`;
