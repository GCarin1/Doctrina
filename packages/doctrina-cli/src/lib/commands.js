// @ts-check
// Single canonical list of top-level `doctrina` commands.
//
// This is the one place the command surface is named. `src/index.js` builds
// its dispatch table for these names (an execution-based test asserts every
// name here resolves to a real handler, so the two never drift), and
// `doctrina validate` compares it against the commands AGENTS.md documents —
// the hub the agent reads first — so a stale command catalog or a reference
// to a command that no longer exists becomes a loud signal instead of silent
// rot (the "AGENTS.md is the source of truth but nothing keeps it fresh" gap).
//
// Keep this sorted by the workflow order used in `--help`, not alphabetically.
// Words the CLI takes in a command's place that are not commands of their
// own: `doctrina help [<command>]` is `--help` (change 0274).
export const COMMAND_ALIASES = ["help"];

export const COMMAND_NAMES = [
  // bootstrap / day-to-day
  "init", "ui", "onboard", "intake", "triage", "work",
  // authoring
  "spec", "change", "contract", "decision", "skill", "intent", "adapter",
  // read / orient
  "prime", "context", "show", "search", "status", "next", "why", "handoff",
  // gates
  "analyze", "clarify", "validate", "coverage", "trace", "review", "verify", "guard", "eval", "close", "doctor",
  // orchestrate
  "workspace", "delivery",
  // maintenance
  "templates", "hooks", "mcp", "index", "watch", "metrics", "report", "completion", "upgrade", "ci",
];

// The full operation surface — every `doctrina <command> [<subcommand>]` a
// user can invoke, each with the one-line summary `--help` prints. This is
// the single source the top-level help is GENERATED from, so an operation
// that exists in a dispatch switch but not here is now a loud test failure
// instead of a hidden feature (`spec set` / `change abandon` shipped and
// stayed invisible to `--help`, AGENTS.md, and the CLI reference — the exact
// drift the AGENTS.md gate could not see because its catalog stops at the
// top-level names). Tests assert: every op resolves to a real handler, the
// top-level words equal COMMAND_NAMES, and the cli-reference docs cover
// every op.
export const OPERATIONS = [
  ["init", "Scaffold AGENTS.md and .doctrina/ in the current directory"],
  ["ui", "The console: type requests, run commands, watch the agent work"],
  ["onboard", "Walk the whole cycle once on this repository, step by step"],
  ["intake", "Store the full project description; print the bootstrap playbook"],
  ["triage", "Classify a request into a lane, and check the runtime surface"],
  ["work", "Brief prompt -> scaffolded change + guided work playbook"],
  ["spec new", "Create a new capability spec (--bug for bug-shape)"],
  ["spec list", "List specs with version, status, and size"],
  ["spec set", "Edit spec headers / a criterion mark and resync the index"],
  ["change new", "Open a change proposal"],
  ["change apply", "Apply spec deltas (ops blocks mechanically; batch ids ok)"],
  ["change archive", "Archive an applied change (batch ids ok)"],
  ["change check", "Pre-close dry-run: everything close would refuse, listed first"],
  ["change tick", "List/tick the unchecked boxes (tasks + verification; --all); a task's Verify runs first"],
  ["change unblock", "A person's decision on a task stopped after 3 failed Verify runs (terminal only)"],
  ["change scope", "The change's scope from its cards' Files: lines, the writes outside it, --add with a reason"],
  ["change approve", "A person's approval of the plan of a change on a Risk: high capability (terminal only)"],
  ["change abandon", "Discard an open change cleanly (recorded in the ledger)"],
  ["change renumber", "Give an open change the next free number (two branches took the same one)"],
  ["change delta", "Add a requirement/criterion/bump to a change's delta (ops written for you)"],
  ["change fill", "Write a change's What, Scope and tasks without editing markdown"],
  ["change card", "One task as an executor receives it: the task, its why, the spec cut to it"],
  ["contract new", "Own the integration surface (ports, env, interfaces)"],
  ["contract list", "List contracts with status and last-updated date"],
  ["contract check", "Verify port collisions, env drift, referenced specs"],
  ["contract pin", "Pin the sha256 of a file a contract depends on; check fails once it changes"],
  ["decision new", "Create the next sequentially numbered ADR"],
  ["decision accept", "Flip a proposed ADR to accepted"],
  ["decision land", "Record that an accepted ADR is now implemented (non-mutating)"],
  ["decision supersede", "Create a new ADR that supersedes an existing one"],
  ["decision list", "List ADRs with status, date, and title"],
  ["decision scope", "Show and propose the capabilities each ADR governs"],
  ["skill new", "Scaffold an on-demand procedural memory skill"],
  ["skill list", "List skills with their descriptions"],
  ["skill sync", "Mirror skill frontmatter descriptions into index.json"],
  ["skill suggest", "Surface fix-shaped lessons worth a skill (--write scaffolds)"],
  ["adapter list", "Inventory agent adapters: installed / available / native"],
  ["adapter add", "Install one agent adapter (additive; never touches AGENTS.md)"],
  ["adapter remove", "Delete the files an adapter installed"],
  ["intent add", "Append a new product intent anchor post-intake (- [SC5] ...)"],
  ["intent list", "List product.md intent anchors in document order"],
  ["analyze", "Inspect a change folder before applying"],
  ["clarify", "Smell-test a Markdown file for ambiguity (--all for the tree)"],
  ["prime", "Session primer: gates, rules, open work, next steps in one read"],
  ["context", "Print the context pack for a task in read order"],
  ["show", "Point-read a requirement/criterion/ADR (cli-R12, cli-C3, 0007)"],
  ["search", "Search the artifact tree, grouped by category"],
  ["validate", "Run schema and structural checks"],
  ["coverage", "Report acceptance criteria with linked evidence (--strict gates)"],
  ["trace", "Report intent provenance: product intent → specs (--strict gates)"],
  ["review", "Conformance review of your changes vs specs/ADRs/contracts"],
  ["verify", "Run project-declared typecheck/test/build checks (the real gate)"],
  ["mcp", "Serve the tree to an agent as read-only MCP tools (stdio)"],
  ["eval", "Score behavioural eval suites against their floor (.doctrina/evals)"],
  ["guard scan", "Scan the files a commit would carry, or a text, for secrets and personal data"],
  ["guard check", "Whether a path is a protected zone (credentials)"],
  ["guard hook", "Agent pre-tool-use hook: deny protected zones and secrets; ask before the guard's own configuration changes"],
  ["guard log", "What the hook denied or asked, from the git directory — kind and zone, never a value"],
  ["guard profile", "Which fields of a data file hold which personal data — counts, never a value"],
  ["guard fixture", "Write a synthetic copy of a data file: every value replaced, but the fields named with --keep"],
  ["close", "Run the whole close sequence for a change in one pass"],
  ["doctor", "Aggregate diagnostic with per-finding remediation (a driver)"],
  ["status", "One-glance project health dashboard"],
  ["why", "Explain provenance: a capability's chain, or an anchor's (SC1)"],
  ["handoff", "Markdown handoff note: open work, task state, resume command"],
  ["workspace init", "Create a multi-repository workspace (a private git repo of context)"],
  ["workspace add", "Register a repository: in-repo, or shadowed when it cannot carry .doctrina/"],
  ["workspace attach", "Re-create a shadow project's links in its repository"],
  ["workspace detach", "Remove a shadow project's links; the shadow stays"],
  ["workspace list", "Projects with mode, state and open changes"],
  ["workspace tool", "Declare a tool (MCP server) the work uses: role, read or write"],
  ["workspace guard", "Pre-call hook: allow, deny or ask an MCP call from the declared access"],
  ["delivery new", "Open a delivery across repositories; print the orchestration playbook"],
  ["delivery route", "Choose the projects a delivery touches, dependencies first"],
  ["delivery list", "Deliveries with status, ref and closed/total changes"],
  ["delivery status", "Per project: the changes carrying a delivery and their tasks"],
  ["delivery tick", "List or tick a delivery's Release claims"],
  ["delivery observe", "Record what was watched after a delivery's release (or why nothing was)"],
  ["delivery check", "What still keeps a delivery from closing (exit 1 while anything does)"],
  ["delivery close", "Close a delivery once every project's change is closed"],
  ["templates list", "List the templates shipped by the installed CLI"],
  ["templates check", "Compare the project against the recommended template shape"],
  ["templates update", "Additive fixer for check findings (preview; --write applies)"],
  ["hooks install", "Install the pre-commit hook"],
  ["index rebuild", "Regenerate index.json from the artifacts on disk"],
  ["index merge", "The merge driver git runs for index.json (set up by hooks install)"],
  ["next", "Print the recommended next workflow actions"],
  ["watch", "Re-run validate --fix + next on every change (--once for one pass)"],
  ["metrics", "Local git-derived adoption metrics (no network)"],
  ["report", "Markdown digest for a period: changes, gates, git summary"],
  ["completion", "Print bash/zsh/pwsh completions (generated from the catalog)"],
  ["ci", "Emit the CI pipeline for the declared gate sequence (--emit github)"],
  ["upgrade", "Bring an existing project up to the installed CLI (--write applies)"],
];

// ---------------------------------------------------------------------------
// Per-command PURPOSE and WHEN (audit item M2).
//
// The generated surface block was a name index. An agent reading
// "`doctrina trace --strict`" learns that the command exists and nothing
// about what triggers it, what it costs, or what it returns — so learning
// the surface meant running `--help` 35 times, roughly the whole context
// budget spent on a lookup.
//
// Doctrina already solved this for SKILLS: `context` prints a description
// and a `when:` trigger per skill and tells the agent to load the body only
// when the trigger fires. Commands get the same treatment.
//
// `when` is the moment you reach for it, in the agent's own terms.
// `purpose` is one line on what it does. Both are required: a command that
// cannot state its trigger has not earned a place on the surface, and
// `templates check` fails when either is missing.
export const COMMAND_META = {
  init:         { moment: "Bootstrap",  when: "starting a project that has no AGENTS.md yet", purpose: "scaffold AGENTS.md and .doctrina/" },
  ui:           { moment: "Bootstrap",  when: "a human wants to drive the project from one window instead of typing commands", purpose: "the interactive console: requests to the agent, commands, the project's state" },
  onboard:      { moment: "Bootstrap",  when: "the first session in a project, or showing it to someone new", purpose: "walk the whole cycle once, step by step, on this repository" },
  intake:       { moment: "Bootstrap",  when: "you have a full project description and no specs yet", purpose: "store the intent and print the bootstrap playbook" },
  adapter:      { moment: "Bootstrap",  when: "adding or removing an agent's pointer files", purpose: "install/remove agent adapters (additive)" },

  prime:        { moment: "Orient",     when: "at the START of every session", purpose: "gates, open work and next steps in one read (--rules for the full standing rules)" },
  status:       { moment: "Orient",     when: "you need the health of the tree at a glance", purpose: "index, coverage, trace, and artifact counts" },
  next:         { moment: "Orient",     when: "you finished something and do not know what follows", purpose: "the recommended next workflow action" },
  context:      { moment: "Orient",     when: "before working on any task, to load the right files", purpose: "the read pack, assembled to fit a token budget" },
  show:         { moment: "Orient",     when: "you need one requirement, criterion, or ADR, not a file", purpose: "point-read a single artifact by reference" },
  search:       { moment: "Orient",     when: "you do not know which artifact mentions a term", purpose: "search the artifact tree, grouped by category" },
  why:          { moment: "Orient",     when: "you need to justify or trace a capability's existence", purpose: "provenance: intent, proof, ADRs, and history" },
  handoff:      { moment: "Orient",     when: "BEFORE compaction or handing over to another session", purpose: "a resume note: open work, task state, next command" },

  triage:       { moment: "Change",     when: "diagnosing an incident or a runtime symptom — `work` classifies every other request itself", purpose: "classify the lane (product/runtime/chore) and check the declared runtime surface" },
  work:         { moment: "Change",     when: "a request changes behaviour — BEFORE editing code; it classifies the lane itself", purpose: "scaffold a change and print the playbook to execute" },
  spec:         { moment: "Change",     when: "a capability needs creating or its headers advancing", purpose: "create, list, and edit capability specs" },
  change:       { moment: "Change",     when: "driving a change through its lifecycle by hand", purpose: "drive a change by hand — check --verbose previews every delta" },
  decision:     { moment: "Change",     when: "the change decides something a later session must not relitigate", purpose: "record, accept, land, scope, and supersede ADRs" },
  contract:     { moment: "Change",     when: "the change touches ports, env vars, or public endpoints", purpose: "own and verify the integration surface" },
  intent:       { moment: "Change",     when: "new product intent appears after the intake", purpose: "append and list product intent anchors" },
  skill:        { moment: "Change",     when: "a lesson is worth not relearning", purpose: "capture on-demand procedural memory" },

  analyze:      { moment: "Gate",       when: "before applying a change", purpose: "structural pre-flight on a change folder" },
  clarify:      { moment: "Gate",       when: "before applying, or before opening a PR", purpose: "smell-test Markdown for ambiguity" },
  validate:     { moment: "Gate",       when: "after any artifact edit, and before considering work done", purpose: "schema, structure, EARS, and index drift" },
  coverage:     { moment: "Gate",       when: "before claiming a capability is proven", purpose: "acceptance criteria against cited evidence" },
  trace:        { moment: "Gate",       when: "checking that product intent still maps to capabilities", purpose: "intent provenance across the tree" },
  review:       { moment: "Gate",       when: "before handing work back, to self-review it", purpose: "conformance of your changes vs specs/ADRs/contracts" },
  verify:       { moment: "Gate",       when: "the real build gate must run", purpose: "the project's declared typecheck/test/build checks" },
  mcp:          { moment: "Maintain",   when: "wiring an agent that speaks MCP to read the tree through typed tools", purpose: "serve the tree as read-only MCP tools on stdio" },
  eval:         { moment: "Maintain",   when: "an AGENTS.md rule, a playbook or the lane classifier changed and behaviour must still hold", purpose: "score behavioural eval suites against their floor" },
  guard:        { moment: "Gate",       when: "before a commit or a publish, and on every agent tool call through the hook", purpose: "secrets, personal data and protected zones" },
  close:        { moment: "Gate",       when: "a change is implemented and ready to finish", purpose: "the whole closing sequence in one attested pass" },
  doctor:       { moment: "Gate",       when: "something looks wrong and you do not know which gate to ask", purpose: "aggregate diagnostic with per-finding remedies" },

  delivery:     { moment: "Orchestrate", when: "a story or screen must land in more than one repository", purpose: "plan, route, track and close one item of work across repositories" },
  workspace:    { moment: "Orchestrate", when: "the work spans several repositories, or a repository cannot carry .doctrina/", purpose: "register repositories, in-repo or shadowed, in one versioned workspace" },

  templates:    { moment: "Maintain",   when: "customising a scaffold, to see which template file wins", purpose: "where each shipped template resolves from" },
  upgrade:      { moment: "Maintain",   when: "you just updated the doctrina-cli package", purpose: "bring this project up to the installed CLI" },
  index:        { moment: "Maintain",   when: "the index drifted from the tree", purpose: "regenerate index.json from the artifacts on disk" },
  hooks:        { moment: "Maintain",   when: "setting up a repo so drift cannot be committed", purpose: "install the pre-commit gate" },
  watch:        { moment: "Maintain",   when: "you want the tree re-synced on every save", purpose: "re-run validate --fix and next continuously" },
  metrics:      { moment: "Maintain",   when: "reporting adoption over a period", purpose: "local git-derived adoption metrics" },
  report:       { moment: "Maintain",   when: "summarising a period for a human", purpose: "a Markdown digest of changes, gates, and git" },
  completion:   { moment: "Maintain",   when: "setting up a human's shell", purpose: "print shell completions from the catalog" },
  ci:           { moment: "Maintain",   when: "the declared gate sequence changed and CI must follow", purpose: "emit the CI pipeline from the gate declaration" },
};

// The order moments appear in the generated block.
export const MOMENTS = ["Bootstrap", "Orient", "Change", "Gate", "Orchestrate", "Maintain"];

// The Commands block of `doctrina --help`, generated from OPERATIONS so the
// printed surface can never omit an operation the catalog knows about.
//
// Grouped by the MOMENT an operation is reached for, in the same order as
// the AGENTS.md block, and opened by the two lines a newcomer needs: a flat
// list of sixty operations, deprecated ones mixed in, answered "where do I
// start?" with the whole catalog (change 0174). Deprecated operations stay
// listed — someone types those names — but last, each pointing at its
// replacement.
export function surfaceHelp() {
  // A name longer than the column puts its text on the next line, aligned,
  // so the summaries stay one scannable column at 80 characters.
  const line = (op, text) => op.length < 20
    ? `  ${op.padEnd(21)}${text}`
    : `  ${op}\n  ${"".padEnd(21)}${text}`;
  const out = [
    "Start here:",
    line("doctrina init", "set up this repository (asks for a one-line description)"),
    line("doctrina next", "what to do now — your agent runs the rest from AGENTS.md"),
  ];
  // One line per COMMAND, its subcommands joined: the summary a newcomer
  // scans; `doctrina <command> --help` has each subcommand's detail.
  const live = OPERATIONS.filter(([op]) => !DEPRECATED[op]);
  for (const moment of MOMENTS) {
    const cmds = [...new Set(live.map(([op]) => op.split(" ")[0]))]
      .filter((cmd) => COMMAND_META[cmd]?.moment === moment);
    if (cmds.length === 0) continue;
    out.push("", `${moment}:`);
    for (const cmd of cmds) {
      const ops = live.filter(([op]) => op.split(" ")[0] === cmd);
      const subs = ops.map(([op]) => op.split(" ")[1]).filter(Boolean);
      const text = ops.length === 1 ? ops[0][1] : capitalise(COMMAND_META[cmd].purpose);
      const op = subs.length > 0 ? `${cmd} ${subs.join("|")}` : cmd;
      // A compact moment's long invocation stands alone rather than wrapping
      // onto a second line (change 0220): `doctrina <cmd> --help` has the rest.
      out.push(COMPACT_MOMENTS.has(moment) && op.length >= 20 ? `  ${op}` : line(op, text));
    }
  }
  const old = OPERATIONS.filter(([op]) => DEPRECATED[op]);
  if (old.length > 0) {
    out.push("", "Deprecated (still run, with a notice on stderr):",
      ...old.map(([op]) => line(op, `→ ${DEPRECATED[op].use}`)));
  }
  return out.join("\n");
}

const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------------------
// The CLI-owned AGENTS.md command-surface block (operator review 2026-07-19,
// meta-conclusion): for an agent, AGENTS.md IS the discovery interface — it
// never runs `--help` spontaneously — so every command absent from the hub
// was invisible for ~35 changes (`prime`, `handoff`, `doctor`, `show`, ...).
// The fix is a marker-delimited section GENERATED from OPERATIONS, so the
// hub's catalog is the CLI's catalog by construction: `init` scaffolds it,
// `templates check` flags it stale, and `templates update --write` (hence
// `doctrina upgrade --write`) regenerates exactly the marked span and
// nothing else. Content between the markers is CLI-owned; everything
// outside remains the adopter's, under the additive-only guarantee.

export const SURFACE_BEGIN =
  "<!-- doctrina:surface:begin — CLI-owned block, generated from the installed command catalog. Refreshed by `doctrina upgrade --write`; edits inside are overwritten. -->";
export const SURFACE_END = "<!-- doctrina:surface:end -->";


// Per-command usage hints appended to the generated reference — arguments and
// the flags an agent reaches for daily. Cosmetic only; the operation list
// itself always comes from OPERATIONS.
const SURFACE_HINTS = {
  work: '"<prompt>" (--capability · --chore · --from-diff · --quiet)',
  context: "[<cap>] --for \"<task>\" --concat",
  validate: "(--fix)",
  coverage: "--strict",
  trace: "--strict",
  clarify: "--all (--lang pt|en)",
  close: "<id...>",
  upgrade: "--write",
  ci: "--emit github",
  prime: "(session start)",
  handoff: "(before compaction/handover)",
};

// ---------------------------------------------------------------------------
// Deprecations (change 0049).
//
// The surface has a hard 40-line budget precisely so that adding a command
// forces the question "what comes off?" — and for two releases the answer was
// "nothing", while the budget was met by compressing a whole moment onto one
// line (audit finding F23). These are the first two removals, and both are
// MERGES: the surviving command already does everything the retired one did,
// which is why they can go without waiting for usage evidence. Usage counts
// can tell you a command is unloved; only redundancy can tell you it is
// unnecessary, and an unloved command that does something nothing else does
// has to stay.
//
// A deprecated operation keeps working, warns once on the way through, and
// leaves the surface block — an agent should not reach for it, and the block
// is the list of things to reach for. Removal is a later, separate change.
export const DEPRECATED = Object.freeze({
  "analyze": {
    since: "0.17.0",
    use: "doctrina change check",
    why: "check reports the same structural checks first, then the ops dry-run and the archive-gate preview — it answers 'would the close pass?', so it also exits 1 while a Verification box is open; `change apply` still refuses what analyze refused",
  },
  "report": {
    since: "0.17.0",
    use: "doctrina status --view report",
    why: "status renders the same digest from the same collector; --agent-changelog is status --view agent-changelog",
  },
  "skill sync": {
    since: "0.17.0",
    use: "doctrina index rebuild",
    why: "the rebuild registers every skill and mirrors its description, keeping a written one over a scaffold placeholder",
  },
  "templates check": {
    since: "0.17.0",
    use: "doctrina upgrade",
    why: "the upgrade preview reports every template finding, each with its fix, and exits 1 while one is left",
  },
  "templates update": {
    since: "0.17.0",
    use: "doctrina upgrade --write",
    why: "the upgrade's first step is this update, previewed without --write and applied with it",
  },
});

// A deprecated operation that has since been REMOVED. Typing the old name
// answers with its replacement instead of "unknown command, did you mean
// ...?" — whoever still has it in a script or a habit learns the one thing
// they need. Usage class: the fix is the invocation (ADR 0018).
export const REMOVED = Object.freeze({
  "constitution": { since: "0.17.0", use: "doctrina prime --rules" },
  "change diff": { since: "0.17.0", use: "doctrina change check --verbose" },
});

/** The removal record for an invocation, or null. */
export function removalFor(argv) {
  const words = argv.filter((a) => !a.startsWith("-"));
  return REMOVED[words.slice(0, 2).join(" ")] ?? REMOVED[words[0] ?? ""] ?? null;
}

/** The deprecation record for an invocation, or null. */
export function deprecationFor(argv) {
  const words = argv.filter((a) => !a.startsWith("-"));
  const two = words.slice(0, 2).join(" ");
  const one = words[0] ?? "";
  return DEPRECATED[two] ?? DEPRECATED[one] ?? null;
}

// The declared size budget for the generated block. A surface that cannot
// describe itself in this many lines is too large — the answer is to cut
// commands (M8), never to raise the number.
export const SURFACE_LINE_BUDGET = 40;

// Moments an agent works IN get a trigger per command. "Maintain" is
// compressed to one line: those commands are reached for by a human after
// an upgrade or when wiring a repo, not by an agent mid-loop, and giving
// each its own line pushed the block past its budget. The budget is the
// forcing function — a surface that cannot describe itself in 40 lines is
// too large, and the answer is to cut commands (M8), not to raise it.
// "Orchestrate" is compact too (change 0220): an orchestrating session reads
// the workspace's own AGENTS.md, which carries the delivery playbook in full;
// inside one repository the commands only need to be discoverable.
const COMPACT_MOMENTS = new Set(["Orchestrate", "Maintain"]);

// The full managed section, heading included, between the markers.
//
// Organised by MOMENT rather than by category, and each line carries the
// trigger: an agent scanning it learns WHEN to reach for a command, which
// a name index never told it. Same shape `context` prints for skills —
// description plus `when:`, body on demand.
// TWO PROFILES OF THE SAME CATALOG (change 0251).
//
// `full` names every command, by moment. It is what this block has always
// been, and it costs 37 lines of a file capped at 150 that an agent reads
// on every turn — for 39 commands, most of which a session never reaches
// for. `core` names the loop a session actually runs and defers the rest to
// `doctrina --help`, which is where the playbook a command prints already
// sends the agent for the next step. A project chooses in
// `.doctrina/config.json` ("surface"); `init` writes `core` for a new one.
export const SURFACE_PROFILES = Object.freeze(["full", "core"]);
export const CORE_SURFACE = Object.freeze(["prime", "work", "context", "close", "next", "validate", "doctor", "handoff"]);

function coreSurfaceMarkdown() {
  const lines = [
    "## Doctrina command surface (generated — reach for these, don't hand-author)",
    "",
    "The loop a session runs. Each command prints the next step; the CLI",
    "scaffolds from canonical templates and syncs `index.json`.",
  ];
  for (const cmd of CORE_SURFACE) {
    const meta = COMMAND_META[cmd];
    const hint = SURFACE_HINTS[cmd] ? ` ${SURFACE_HINTS[cmd]}` : "";
    lines.push(`- \`doctrina ${cmd}${hint}\` — ${meta.purpose}. *When:* ${meta.when}.`);
  }
  lines.push("**Everything else** — specs, changes by hand, decisions, contracts, skills, the single gates, " +
    "workspaces and deliveries: `doctrina --help` lists every command with its moment, and " +
    "`doctrina <command> --help` its flags. (`\"surface\": \"full\"` in `.doctrina/config.json`, then " +
    "`doctrina upgrade --write`, lists them all here.)");
  return lines.join("\n");
}

/** @param {string} [profile] "full" (every command) or "core" (the session loop) */
export function surfaceMarkdown(profile = "full") {
  if (profile === "core") return coreSurfaceMarkdown();
  // A deprecated operation stays in the catalog — `--help` and the shell
  // completions must still know the name someone types — but leaves this
  // block: it is the list of commands to REACH FOR, and pointing an agent at
  // a name that warns when used is worse than not listing it.
  const subsByCmd = new Map();
  for (const [op] of OPERATIONS) {
    if (DEPRECATED[op]) continue;
    const [cmd, sub] = op.split(" ");
    if (!subsByCmd.has(cmd)) subsByCmd.set(cmd, []);
    if (sub) subsByCmd.get(cmd).push(sub);
  }
  const invocation = (cmd) => {
    const subs = subsByCmd.get(cmd) ?? [];
    const hint = SURFACE_HINTS[cmd] ? ` ${SURFACE_HINTS[cmd]}` : "";
    return subs.length > 0 ? `${cmd} ${subs.join("|")}` : `${cmd}${hint}`;
  };

  const lines = [
    "## Doctrina command surface (generated — reach for these, don't hand-author)",
    "",
    // Two lines, not three. This block is always-loaded context inside a
    // file with a hard 150-line budget, so its own preamble competes with
    // the commands it introduces — and a command an agent never discovers
    // costs more than a sentence of prose ever saves.
    "Every command, with the moment you reach for it. The CLI scaffolds from",
    "canonical templates and syncs `index.json`. Flags: `doctrina <cmd> --help`.",
  ];
  for (const moment of MOMENTS) {
    const cmds = COMMAND_NAMES.filter((n) => COMMAND_META[n]?.moment === moment && !DEPRECATED[n]);
    if (cmds.length === 0) continue;
    if (COMPACT_MOMENTS.has(moment)) {
      // Each name still carries the `doctrina ` prefix: the compact line is
      // read by validate's drift gate too, which only recognises a command
      // reference in that form.
      lines.push(`**${moment}** (triggers: \`doctrina <command> --help\`) — ` +
        cmds.map((n) => `\`doctrina ${invocation(n)}\``).join(" · "));
      continue;
    }
    lines.push(`**${moment}**`);
    for (const cmd of cmds) {
      const meta = COMMAND_META[cmd];
      lines.push(`- \`doctrina ${invocation(cmd)}\` — ${meta.purpose}. *When:* ${meta.when}.`);
    }
  }
  return lines.join("\n");
}

// The block as written to AGENTS.md: markers wrapping the generated section.
export function surfaceBlock(profile = "full") {
  return `${SURFACE_BEGIN}\n${surfaceMarkdown(profile)}\n${SURFACE_END}`;
}

// The block's CANONICAL POSITION, defined once — by the shipped template,
// which is the only place the intended layout exists.
//
// `templates update` used to APPEND the block, so the same CLI produced two
// different AGENTS.md layouts: third section on a fresh `init`, dead last
// after an `upgrade` — behind 117 lines the agent reads first, which is the
// attention problem design principle #2 exists to prevent, and with no
// heading of its own before it, so a hierarchical parse read the command
// surface as content of "## What never goes in this file" (audit item C4).
//
// Returns { after, before }: the heading text the block follows in the
// template, and the heading it precedes. Either may be null.
export function surfaceAnchors(templateText) {
  const block = findSurfaceBlock(templateText);
  if (!block) return { after: null, before: null };
  const headingsBefore = [...templateText.slice(0, block.start).matchAll(/^##\s+.*$/gm)];
  const headingAfter = templateText.slice(block.end).match(/^##\s+.*$/m);
  return {
    after: headingsBefore.length > 0 ? headingsBefore[headingsBefore.length - 1][0].trim() : null,
    before: headingAfter ? headingAfter[0].trim() : null,
  };
}

// Place `block` into `text` at the canonical position, returning the new
// text. Used by both `init` (via the template, which already has it there)
// and `templates update` (on a project that has none), so the two produce
// the same layout and running it twice is a no-op.
export function placeSurfaceBlock(text, block, anchors) {
  const existing = findSurfaceBlock(text);
  if (existing) return text.slice(0, existing.start) + block + text.slice(existing.end);

  const lines = text.split("\n");
  const headingIndex = (heading) =>
    heading ? lines.findIndex((l) => l.trim() === heading) : -1;

  // A section ends at the next heading OR at the start of another CLI-owned
  // block. The marker comment precedes that block's heading, so scanning for
  // headings alone would place this block BETWEEN a marker and its own
  // heading — nesting the two, after which the next regeneration treats the
  // outer span as stale and deletes everything inside it. That corrupted a
  // real file before this guard existed.
  const isBoundary = (line) => /^##\s+/.test(line) || /^\s*<!--\s*doctrina:\w+:begin/.test(line);

  // Preferred: immediately after the section the template puts it after.
  const afterIdx = headingIndex(anchors.after);
  if (afterIdx >= 0) {
    let end = afterIdx + 1;
    while (end < lines.length && !isBoundary(lines[end])) end += 1;
    const head = lines.slice(0, end).join("\n").replace(/\s+$/, "");
    const tail = lines.slice(end).join("\n");
    return `${head}\n\n${block}\n\n${tail}`.replace(/\n{3,}/g, "\n\n");
  }

  // Next: immediately before the section the template puts it before.
  const beforeIdx = headingIndex(anchors.before);
  if (beforeIdx >= 0) {
    const head = lines.slice(0, beforeIdx).join("\n").replace(/\s+$/, "");
    const tail = lines.slice(beforeIdx).join("\n");
    return `${head}\n\n${block}\n\n${tail}`.replace(/\n{3,}/g, "\n\n");
  }

  // Last resort: append, with a trailing newline so the file stays well-formed.
  return `${text.replace(/\s+$/, "")}\n\n${block}\n`;
}

// Locate the managed block in an AGENTS.md text. Returns
// { start, end, inner } (string offsets; inner excludes the marker lines)
// or null when either marker is absent.
export function findSurfaceBlock(text) {
  return findMarkedBlock(text, "surface");
}

// Shared locator for the CLI-owned marker blocks (surface, changed).
// Returns { start, end, inner } as string offsets, or null when either
// marker is missing.
function findMarkedBlock(text, name) {
  // Note the doubled backslashes: these are TEMPLATE literals, so `\s`
  // would collapse to a bare "s" before the RegExp ever sees it.
  const begin = text.match(new RegExp(`<!--\\s*doctrina:${name}:begin[\\s\\S]*?-->`));
  if (!begin) return null;
  const endRe = new RegExp(`<!--\\s*doctrina:${name}:end\\s*-->`);
  const end = endRe.exec(text.slice(begin.index + begin[0].length));
  if (!end) return null;
  const innerStart = begin.index + begin[0].length;
  return {
    start: begin.index,
    end: innerStart + end.index + end[0].length,
    inner: text.slice(innerStart, innerStart + end.index).replace(/^\r?\n|\r?\n$/g, ""),
  };
}

// Extract the set of top-level `doctrina <command>` references that appear in
// CODE context (fenced blocks or inline backtick spans) of a Markdown file —
// AGENTS.md, typically. Restricting to code context avoids matching prose like
// "the doctrina framework", which is not a command reference. Both the bare
// `doctrina <cmd>` and the `npx doctrina-cli <cmd>` forms are recognised.
export function referencedCommands(markdown) {
  const out = new Set();
  const chunks = [];
  // Pull fenced blocks first and strip them out, so the inline-span scan below
  // cannot mis-pair backticks across a fence boundary (a fence's own backticks
  // would otherwise shift which inline spans pair up).
  const rest = markdown.replace(/```[\s\S]*?```/g, (block) => {
    chunks.push(block);
    return "\n";
  });
  for (const m of rest.matchAll(/`[^`]+`/g)) chunks.push(m[0]);
  const hay = chunks.join("\n");
  for (const m of hay.matchAll(/(?:npx\s+doctrina-cli|doctrina)\s+([a-z][a-z-]+)/g)) {
    out.add(m[1]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// The agent-facing changelog (M2, part 3).
//
// Reported from real use: when a new command shipped, the LLM driving
// Doctrina had no idea the capability existed. It only found out by running
// `doctrina --help` — which it had no reason to run, because nothing told
// it anything had changed.
//
// CHANGELOG.md is 46 KB of human prose and far too large to carry into a
// context window. This is three to six lines stating only what alters
// AGENT behaviour: a new capability, a changed trigger, a removed command.
// `upgrade --write` refreshes it, so an agent reading AGENTS.md after an
// upgrade learns what is new without being told to look.

export const AGENT_CHANGELOG_BEGIN =
  "<!-- doctrina:changed:begin — CLI-owned. Regenerated by `doctrina upgrade --write`. -->";
export const AGENT_CHANGELOG_END = "<!-- doctrina:changed:end -->";

// What changed for an AGENT, per version. Keyed by the version that
// introduced it. Only entries that alter what an agent should DO belong
// here — a bug fix nobody's behaviour depends on does not.
export const AGENT_CHANGELOG = {
  // Each entry lists only ITS OWN delta. The series carries the rest
  // forward (see agentChangelogEntries), so a patch never has to restate
  // the minor that introduced the commands, and never silently erases it.
  // 0.29.5 changes nothing an agent must do differently: coverage reads a
  // .NET `*Tests.cs` file as the test it is.
  "0.29.5": [],
  // 0.29.4 changes nothing an agent must do differently: a guard that fails
  // asks, naming its error.
  "0.29.4": [],
  // 0.29.3 changes nothing an agent must do differently: a hook that cannot
  // run doctrina asks, and the question names its fix.
  "0.29.3": [],
  // 0.29.2 changes nothing an agent must do differently: the `plan:` line
  // names its own command (AGENTS.md's 150-line budget keeps the block at four).
  "0.29.2": [],
  "0.29.1": [
    "On a `Risk: high` capability the playbook opens with `approval first:` — write the plan, then stop. A new capability is `change delta <id> <new-name>`, never `spec new`; a refused close lists every blocker — fix them all.",
  ],
  "0.29.0": [
    "`doctrina change tick <id> <n>` runs the card's `Verify:` and ticks on its pass. After a second failure change the approach; after a third stop and tell the person — editing the card does not clear it.",
    "A person's decision is theirs: approving a `Risk: high` change, lowering a risk and going past a stopped task run only in their terminal. Say what waits for them; never pass `--force --reason`.",
    "The guard hook denies secrets and asks before a push, a file of real records or a gate's configuration: read its reason, do not look for another way to the same file, and work from the copy `doctrina guard fixture <file>` writes.",
  ],
  "0.28.0": [
    "Record a delivery's ## Observability with `doctrina delivery observe <id> \"<monitor or query, window, what it showed>\"` — or `--na \"<reason>\"` when nothing was deployed to watch. Never append it with `cat >>`.",
    "`doctrina change check <id>` asks what the close asks before its apply (coverage, docs, changelog): fix each `✗ [close]` line it prints, then close.",
    "Cite a proof as a path in backticks, as in verified by `test/x.test.js`; `change delta` prints the id each appended line gets (`new auth-R3`, `new auth-C4`) — cite those in task cards.",
  ],
  "0.27.1": [
    "`doctrina change check <id>` now asks what the close asks before its apply (coverage, docs, changelog): trust its `ready to close`, and fix each `✗ [close]` line it prints.",
    "Cite a proof as a path in backticks, as in verified by `test/x.test.js`, or coverage does not read it; `change delta` names a [verified] criterion without one, and `spec set --criterion <n>:verified:<path>` quotes it.",
    "`change delta` prints the id each appended line gets (`new auth-R3 · event 2`, `new auth-C4`): cite those in task cards. `--append-header \"Implementation: <clause>\"` adds to the note; a new state is `--op \"set-header Implementation: <state> — …\"`.",
  ],
  "0.27.0": [
    "With no `.doctrina/verify.json`, `doctrina change tick <id> --all` leaves \"Automated checks pass\" unticked and the close refuses: declare the gate first (`doctrina verify --init`; with no code it checks the specs).",
    "Write a spec whole by flag: `doctrina spec new <cap> --purpose … --requirement \"<section>: …\" --criterion … --source \"src/<area>/**\" --status active --implementation …`; `doctrina spec set <cap> --source …` adds the Source header. Never insert headers with sed.",
    "Task cards by flag: `doctrina change fill <id> --task \"<task> | Files: … | Verify: …\"`; a delivery with no tracker item: `doctrina delivery new \"<title>\" --story \"<the request>\"`.",
  ],
  "0.26.0": [
    "Orchestrating a delivery from the workspace root: `doctrina delivery status <id> --cards` prints each repository's next task card, and `doctrina workspace list --docs` names each project's specs, open changes and decisions (ADR 0041).",
    "`doctrina work --delivery` prints the short playbook; `doctrina work --resume <id>` prints the whole one.",
    "Fill a new spec by flag: `doctrina spec new <cap> --purpose \"…\" --requirement \"<section>: <text>\" --criterion \"[unverified] …\" --realizes \"…\"` — do not rewrite the scaffold with a script.",
  ],
  "0.25.0": [
    "Give a verify check `\"capabilities\": [\"<cap>\"]` when it proves one part of the product (a database E2E suite): `doctrina close` runs it only for a change that touches those capabilities or what depends on them, and names the checks it left out (ADR 0040).",
    "`doctrina verify --only <cap>[,<cap>]` runs the close's cut by hand; a plain `doctrina verify` still runs every check, and a check with no \"capabilities\" runs for every change.",
    "Split a spec over its 400-line cap as a change: an ADDED delta for the new spec and `remove-requirement` / `remove-criterion` ops (highest number first) in the source; the skill `split-an-oversized-spec` has the steps.",
  ],
  "0.24.0": [
    "`doctrina close` undoes its own apply when verify (or any step before the archive) stops it: the specs, proposal and index are put back and named (ADR 0039). Fix and run `doctrina close <id>` again; only a change applied by hand resumes.",
    "Prose sections have delta ops: `--append-section \"Out of scope: - …\"` and `--replace-section \"Purpose: …\"`; `--extend-requirement \"<section> <n>: <text>\"` adds to the end of a requirement. Do not edit a spec by hand for these.",
    "`--append-header` on Source, Depends on or Realizes joins with \", \" and skips an item already listed; `doctrina decision supersede 0003 0005 \"<title>\"` replaces two or more ADRs with one.",
  ],
  "0.23.0": [
    "`doctrina close` asks coverage and the docs gate before it writes anything — a close they would stop refuses with nothing written (ADR 0037); a change with no delta carries the tree's unproven criteria.",
    "Say where a proof runs: cite it \"— verified by `tests/x.rs` (on windows)\" or \"(needs AEGIS_POSTGRES_URL)\", and give the verify check `\"on\"` / `\"needs\"` (ADR 0038). Never cite a file git ignores.",
    "Write a change without editing markdown: `doctrina change fill <id> --what \"…\" --scope \"…\" --task \"…\"`; in a delta, `--cite-criterion \"<n>: <path>\"` and `--append-header \"<Name>: <text>\"`. A replace prints the line it takes out — check it is the one you meant.",
  ],
  "0.22.9": [
    "`doctrina close` ticks the Verification boxes its gates prove (\"Automated checks pass\", the criteria box) when verify and coverage pass; `doctrina change tick <id> --all` leaves them for it. Tick by hand only the boxes no gate checks.",
  ],
  "0.22.8": [
    "`doctrina change delta` removes the RANKED GUESS comment of a guessed delta when it writes the first op — do not delete it by hand. The stale-line advice it prints is advice: edit a line that is no longer true, leave one that still is.",
  ],
  "0.22.7": [
    "`doctrina close` asks proof only for the criteria its change writes; an absorbed baseline's `[unverified]` criteria show as carried, never as a failure (ADR 0034). Never flip a mark to get through: `doctrina spec set <cap> --criterion \"<n>:verified:<path to the test>\"` cites the proof, and a bare `<n>:verified` is refused.",
    "A repository that holds specs but no code declares `doctrina spec set <cap> --implementation \"planned — <where the code lives>\"`; `doctrina intake --converted` refuses while `product.md` is still the template.",
  ],
  "0.22.6": [
    "In a repository that already has code, start with `doctrina intake --from-code`. `doctrina change delta` on a guessed delta confirms its capability (the RANKED GUESS comment goes); a spec line the delta left stale is edited in the spec itself, in the same change.",
    "A criterion no test proves yet is `[unverified] <signal>` with no citation; every example now shows that. `doctrina spec set <cap> --implementation auto` writes its own note when nothing is proven.",
  ],
  "0.22.5": [
    "`doctrina close` refuses before applying anything while a task or Verification box is unchecked: prove each, tick it, then close. A delivery done locally records why a Release box does not apply: `doctrina delivery tick <id> <n> --na \"<reason>\"`.",
    "Change a requirement or a criterion in place with `doctrina change delta <id> <cap> --replace-requirement \"<section> <n>: <text>\"` / `--replace-criterion \"<n>: <text>\"`; set headers with `doctrina spec set` (`--status`, `--implementation`, `--realizes`), not by hand.",
    "When the intake states no success criterion, each spec says `**Realizes:** n/a — <why>` (`spec set <cap> --realizes`); `next` stops asking for `[SC1]` anchors.",
    "`doctrina verify` fails a test check that ran no test (`# tests 0`): write the test, or declare an `expect` block.",
  ],
  "0.22.4": [
    "Write a criterion `[unverified]` with NO citation until a test proves it — a placeholder (\"verified by `a definir`\", `TBD`, a path that does not exist) is named by `coverage` and `validate` as proving nothing. A person's QA run is `[manual]` citing a manual check of verify.json (`verify:<check>`), counted once `doctrina verify --signoff \"<check>=<note>\"` records it.",
    "Requirements may be written in Portuguese EARS (`O sistema deve…`, `Quando …, o sistema deve…`, `Enquanto…`, `não deve…`, `Onde …, o sistema pode…`); `validate` reads both languages.",
    "In a repository with no code, `doctrina verify --init` declares a gate over the specs (validate, clarify): run it, then tick \"Automated checks pass\". `next` and `handoff` name what the archive will refuse.",
    "`change delta`, `change check` and `apply` warn about a requirement in the wrong EARS shape and about every spec line that still cites a value the delta replaced: rewrite that prose in the same change.",
  ],
  // 0.22.3 lets the person trust a folder for Cursor from the console
  // (/allow 1 → --trust): nothing an agent does differently.
  "0.22.3": [],
  "0.22.2": [
    "Started from the console, a call you are refused is listed for the person to approve with `/allow`: say which command you need and stop, instead of trying alternatives; the `doctrina` on your PATH there is the console's own.",
    "At a workspace root a command that needs a project says so and names `doctrina delivery new`: do one repository's work in that repository (`cd <repository>`), never `doctrina init` at the root.",
    "A `[verified]` criterion cites the test or the verify check (`verify:<check>`) that proves it — any other file fails `coverage --strict` as verified by no test; mark it `[inspected]` when reading the file is the proof.",
  ],
  // 0.22.1 fixes the release workflow, the typecheck toolchain and a lost
  // index entry under parallel `work`: nothing an agent does differently.
  "0.22.1": [],
  "0.22.0": [
    "An edit that changes nothing a spec says opens no change: `doctrina work` answers `direct` and exits 0 — edit, run `doctrina verify`, commit. `--force` only when a sentence of a spec does change.",
    "Run `doctrina hooks install` once in each clone and commit the `.gitattributes` it writes: `index.json` and the ledger then merge across branches. Two open changes with one number: `doctrina change renumber <id>`.",
    "A requirement that claims something of every input is proven by a property-based test: claim it with `doctrina change delta <id> <cap> --property \"…\"`; an example test cited for `[property]` fails `coverage --strict`. `doctrina coverage --properties` lists the candidates.",
    "A request \"sent by the Doctrina console <name>\" is done in this repository and your last message is its report — never hand it on. Told other consoles are open, `doctrina ui --send <name> \"<self-contained task>\"` hands one a task and waits for the report.",
    "A new project's AGENTS.md lists the session loop only (`surface: core`); `doctrina --help` has every command. `doctrina onboard` walks a newcomer through the cycle; `init --preset <dir>` lays an organisation's preset.",
  ],
  "0.21.0": [
    "At a workspace root, `next`, `handoff`, `status`, `validate`, `context`, `doctor` and `metrics` answer for the workspace; never `doctrina init` there or in a shadowed repository's clone — the commands name `doctrina workspace attach` instead.",
    "A task card carries the delta, the delivery's story and every binding decision, global ones included: as an executor, stop and report when the story or the task contradicts one; a card on placeholder tasks means the planner writes them first (`doctrina work --resume <id>`).",
    "Run the command lines the CLI prints as printed: paths and titles are quoted for the shell, and tracker text stays data.",
    "Cursor: the core loop is skills in `.cursor/skills/doctrina-*/`; run `doctrina upgrade --write` to move an older install. With a tool declared the guard fails closed — a refused call means fix the install or ask the human.",
    "Absorb: after writing specs by hand run `doctrina validate --fix`; a stored code inventory resumes with a bare `doctrina intake`, never `--from-code` again.",
  ],
  "0.20.0": [
    "Work across repositories is a delivery: from the workspace, `doctrina delivery new \"<title>\" --ref <id>`, then follow its playbook — route, one change per repository with `doctrina work \"<title>\" --delivery <id>`, close each, then `doctrina delivery close <id>`.",
    "Write tasks as self-contained cards (indented `Files:`, `Requirement:`, `Verify:` lines) and hand an executor `doctrina change card <id>`; one writer per repository, and only the planner closes (ADR 0030).",
    "An existing codebase with no specs: `doctrina intake --from-code`, then the absorb playbook — describe what the code does today and send what it cannot tell to the human as open questions.",
    "A repository that may not carry `.doctrina/` is a workspace shadow: its `.doctrina/` is a link, hidden from its git — never commit it there; commit the workspace.",
    "MCP tools declared in the workspace are read-only unless declared `write`: a refused or held call means ask the human, never route around it.",
  ],
  "0.19.0": [
    "A request that changes behaviour is a change opened BEFORE code, whether or not it names Doctrina; say its id in your first sentence to the human, and repeat the `Tell the human:` line `work` and `close` print.",
    "`doctrina context <cap> --for \"<task>\" --concat` is now lean (no AGENTS.md, ADR digests, the spec sliced to the task) — read it before editing; `prime` is state, not the spec. `--full` gives the whole text.",
    "Project skills are exported to `.agents/skills/` and `.claude/skills/`, where your agent lists skills — use them; edit `.doctrina/skills/`, never the exports.",
    "`work` holds (exit 3) a request that repeats an open change or one archived in the last 14 days: resume it, or tell the human it is done and where; `--force` only for genuinely new work.",
    "Hooks: `doctrina adapter add claude|cursor` merges session/prompt hooks (`prime --hook`, `prime --pulse`) into the agent's settings.",
  ],
  "0.18.0": [
    "`doctrina change delta <id> <capability> --requirement \"<section>: <text>\" --criterion \"<text>\" --bump minor` writes the ops lines for you and dry-runs them against the spec — stop hand-writing ops blocks.",
    "`close` runs `verify --reuse`: running `doctrina verify` yourself right before `doctrina close` is no longer paid twice, and a batch close runs the suite once. Use `verify --affected` while working when checks declare `\"paths\"`.",
    "The review inside `close` counts the change's own deltas as spec updates and reports code under other capabilities in ONE line — read it: either this change forgot a delta or other work is lying in the tree.",
    "`close` ends by listing other open changes that look finished or are a week old; close them with the `doctrina close <id>` it prints. `next` no longer suggests `change archive`.",
    "A spec can shrink: `remove-requirement <section> <n>` / `remove-criterion <n>`, and `doctrina work --consolidate <cap>` when a spec has grown past what it needs to say.",
  ],
  "0.17.0": [
    "Preview a close with `doctrina change check <id>` (it exits 1 while a Verification box is open), then run `doctrina close <id>` — do not run `analyze`, `change apply` or `change archive` by hand; a chore closes the same way.",
    "Deprecated names still run with a notice — use the replacement: `analyze` → `change check`, `report` → `status --view report`, `skill sync` → `index rebuild`, `templates check|update` → `upgrade [--write]`. `constitution` and `change diff` are removed (exit 2).",
    "`doctrina upgrade` now reports an installed slash command that still teaches a retired command; run the fix it prints (`doctrina adapter add <agent> --force`).",
    "`doctrina work \"<prompt>\" --design` also scaffolds design.md — no need to fall back to `change new` for a change with non-trivial choices.",
    "A new tasks.md has no Closing steps — the close applies, archives and indexes. `intake --converted` refuses while `validate` reports an error; a change reference is its folder name, never a path (exit 2).",
  ],
  "0.16.0": [
    "A reference or path that does not resolve now answers exit 2 (USAGE) everywhere — `clarify`, `show`, `why`, `analyze`, `context`, `change check`, `spec set`, `decision accept|scope`. Correct the invocation; retrying it unchanged never succeeds.",
    "The `--json` envelope names the OPERATION in `command` and carries arguments in `args` — branch on those two, not on a joined string. An undeclared flag now answers with `{ok: false, exit_code: 2}` instead of an empty stdout.",
    "`analyze` executes a MODIFIED delta's `ops` block, so `analyze`, `change apply` and `close` all refuse the same unappliable block. Fix the ops before closing; a delta with no ops block is still a legitimate manual merge.",
    "`validate` refuses more: an active spec declaring no acceptance criteria, an empty artifact, a scaffold section left unwritten, a reference that resolves to nothing. Write the criteria before flipping a spec to `active`.",
    "`change new <id>` requires the `NNNN-slug` shape (lowercase letters, digits, hyphens) and writes nothing otherwise — `doctrina work \"<prompt>\"` derives one for you.",
  ],
  "0.15.1": [
    "Exporting a variable under a name that is not its source's is routine — declare it in the Wiring row's Origin cell as `<origin>:<source>` (e.g. `secrets:NPM_TOKEN`) and RT02 stays silent until either side moves.",
  ],
  "0.15.0": [
    "`doctrina triage \"<prompt>\"` — classify a request as PRODUCT / RUNTIME / CHORE BEFORE scaffolding. `work` now holds a runtime-shaped prompt with exit 3 and points here; `--force` opens the change anyway.",
    "`contract check` now holds the declared wiring to the implementation: a `vars`/`secrets` variable no workflow exports, a default an empty CI value never triggers, an unvalidated enum, a selector matching zero targets (RT01-RT05).",
    "A `verify` check may declare `expect`, so a run that exits 0 having executed NOTHING fails the gate; an `[orchestration]` acceptance criterion is proven by citing such a guarded check (`verify:<name>`), not by a citation that merely resolves.",
    "A spec may declare an ordered `### Pipeline`; `validate` refuses a step that requires what a later step produces. `validate --runtime` adds the runtime gate.",
    "`skill suggest --from-error <text|file>` drafts a skill from the failure on screen; `context --for` now ranks skills by their trigger.",
  ],
  "0.14.0": [
    "`doctrina adapter add|remove|list` — add an agent without re-scaffolding; `init --force` no longer overwrites authored AGENTS.md/product.md.",
    "`doctrina change apply` now refuses what `analyze` refuses; `change check` previews a close, `change tick` checks boxes in bulk.",
    "Exit codes are a 5-class contract: 1 gate, 2 usage, 3 precondition, 4 environment. Branch on the code, not the prose.",
    "A change that alters a documented surface must carry its docs — `close` refuses otherwise (`--force` records the gap).",
    "Project templates under `.doctrina/templates/` now override the bundled ones, per file.",
  ],
};

// The block written into AGENTS.md for a given version. Empty string when
// that version has no agent-visible changes.
// How many bullets the block may carry. Not a style preference: AGENTS.md
// is always-loaded context under a hard 150-line budget, and at the current
// template size five bullets is exactly what fits. Raising this means
// cutting elsewhere — see the `agents-md-lines` budget in the contract.
export const AGENT_CHANGELOG_MAX_BULLETS = 5;

/**
 * The bullets an agent arriving at `version` needs, newest first.
 *
 * Keyed per version, but rendered per MINOR SERIES. The block REPLACES its
 * predecessor in AGENTS.md rather than accumulating, so rendering only the
 * current version's own entry meant every patch silently erased the minor
 * that introduced the commands: an agent upgrading 0.14.0 -> 0.15.1 would
 * read one bug fix and never learn `triage` exists. The alternative —
 * making each patch author restate the whole minor by hand — worked once
 * and does not scale, because the restating is invisible and the third
 * patch quietly drops a line to fit the cap.
 *
 * So the series carries itself, newest first, and the cap truncates the
 * OLDEST. A fact that must outlive its series does not belong here: it
 * belongs in the surface block or the docs, which is the honest place for
 * something permanent.
 */
export function agentChangelogEntries(version) {
  const series = String(version).split(".").slice(0, 2).join(".");
  const versions = Object.keys(AGENT_CHANGELOG)
    .filter((v) => v.split(".").slice(0, 2).join(".") === series && compareVersions(v, version) <= 0)
    .sort((a, b) => compareVersions(b, a));
  const out = [];
  for (const v of versions) out.push(...(AGENT_CHANGELOG[v] ?? []));
  return out.slice(0, AGENT_CHANGELOG_MAX_BULLETS);
}

// Numeric semver comparison — "0.15.10" must sort above "0.15.9", which a
// string compare gets wrong.
function compareVersions(a, b) {
  const pa = String(a).split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b).split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function agentChangelogMarkdown(version) {
  const entries = agentChangelogEntries(version);
  if (entries.length === 0) return "";
  return [
    `## What changed in ${version}`,
    "",
    ...entries.map((e) => `- ${e}`),
  ].join("\n");
}

export function agentChangelogBlock(version) {
  const md = agentChangelogMarkdown(version);
  if (!md) return "";
  return `${AGENT_CHANGELOG_BEGIN}\n${md}\n${AGENT_CHANGELOG_END}`;
}

export function findAgentChangelogBlock(text) {
  return findMarkedBlock(text, "changed");
}
