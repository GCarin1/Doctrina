# Spec — Safeguards

**Capability:** safeguards
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Depends on:** gates, scaffolding
**Source:** `packages/doctrina-cli/src/commands/verify.js`, `packages/doctrina-cli/src/commands/guard.js`, `packages/doctrina-cli/src/lib/secret-guard.js`, `packages/doctrina-cli/src/lib/adapters.js`, `packages/doctrina-cli/src/lib/eval-model.js`, `packages/doctrina-cli/src/lib/data-packs.js`, `packages/doctrina-cli/src/lib/fixture-seal.js`, `packages/doctrina-cli/src/lib/person-decisions.js`, `packages/doctrina-cli/src/lib/shell-line.js`, `packages/doctrina-cli/src/lib/guard-probe.js`
**Last updated:** 2026-12-12
**Version:** 0.14.1

## Purpose

Define what keeps an agent's session from hanging or leaking: the bound on
a build check that never returns, and — added by later changes — the scan
for secrets and personal data in what a commit would carry, and the hook
that refuses an agent's tool call on a protected zone.

Reimplemented on 0.28 from the study branch `estudo/comparativo-orquestracao`
(its changes 0202 and 0203), which was cut from a stale `develop`. A stress
run of that branch showed each protection opt-in and therefore unused, so
here each one is written by the scaffold that a project already runs:
`verify --init` and the claude and cursor adapters.

## Requirements (EARS)

### Ubiquitous

- The system shall write the bound of every check `verify --init` seeds, so that a project gets a bounded gate without having to know the option exists.
- The claude and cursor adapters shall install the guard hook in the agent's settings, and `verify --init` shall seed `guard scan` as the secrets check, so that a project has both without opting in.
- The claude adapter shall install the guard hook on every tool the hook guards (Read, Write, Edit, MultiEdit, NotebookEdit, Bash, PowerShell, Grep, Glob), and `guard` shall be a configuration key `validate`, `doctor` and a preset accept, so that a working guard configuration is never reported as ignored.
- The guard hook shall read a shell word as the shell would — an escaped character, quotes inside a word, a bracket expression, a variable assigned on the same line, a nested shell or interpreter call — before deciding it, shall deny a payload it cannot read when guard.mode is strict, and shall append every deny and ask to doctrina-guard.log in the git directory with the time, agent, tool, kind and zone and never a value; `doctrina guard log` shall print it.
- `doctrina eval` shall score a suite of kind guard — each case a tool call and the answer the hook owes it, deny, ask or allow — with no model, and this repository shall keep its attack suite in .doctrina/evals/guard-attacks.json at a floor of 100%.
- doctrina guard profile shall report which fields of a data file hold which kind of personal data, with counts, and which are free text no detector recognises, and never a value; doctrina guard fixture shall write a copy in which every value is replaced by a fake of its type — recognised data by one that keeps the format and passes the same checks — except in the fields the person names with --keep, where recognised personal data is replaced all the same.
- The system shall count as a capability's risk the higher of the one its spec declares on disk and the one committed.
- The guard hook shall read a shell line as its commands, quotes, redirects, heredocs, substitutions and pipes, and shall decide the program a wrapper, a nested shell or an interpreter's string starts as it decides that program on its own.
- The system shall offer a redaction of a text that replaces each credential its scan reports, placeholders excepted, by `<redacted: <id>>` and names the patterns it replaced.
- The system shall read GitHub Copilot's tool calls in the guard hook — `view`, `create` and `edit` on `path`, as `Read`, `Write` and `Edit` — in the snake_case and the camelCase (`toolName`, `toolArgs`) payloads.
- The system shall print, in `doctrina doctor`, the first line a guard hook that did not answer wrote, and shall name the update only for a CLI that has no guard command.

### Event-driven

- When a verify check declares "timeout" in seconds and is still running past it, the system shall kill the check's whole process tree, report the check as HANG with the fix (close what the test leaves open, or raise the timeout) and run the next check, failing the gate; `verify --init` shall write "timeout": 300 on every check it seeds.
- When `doctrina guard scan` runs, the system shall scan the files git would commit (tracked and unignored), or a text, and report a private key, an AWS, GitHub, Slack or Stripe token, a JWT, a credential in a URL, or a password or key assigned in code under any name as an error (exit 1), and an e-mail address or a home path with a user name as a warning, showing the public prefix of a token format and the length, never a character of the secret, and not reporting a value that is plainly a placeholder.
- When an agent's pre-tool-use hook calls `doctrina guard hook`, the system shall deny reading, writing or naming in a shell command a protected zone — by default .env and .env.* (not .env.example), key files, .npmrc, .netrc and ~/.ssh, ~/.aws, ~/.gnupg and the cloud CLIs' credentials, plus the project's guard.zones — and an edit or command carrying a secret, answering in the claude or cursor format, allowing a payload it cannot read, and loading node's own modules only.
- When an agent's pre-tool-use hook calls `doctrina guard hook` for a search (Grep) or a listing (Glob), or for a PowerShell command, the system shall decide it as it decides a read or a shell command — denying a search path or a filter glob that names a protected zone, and reading a PowerShell path written with backslashes or as -Parameter:value — while a glob with no literal character in its last segment (`*`, `**/*`) is not taken to name a zone.
- When `doctrina doctor` runs on a project whose installed claude or cursor adapter carries the Doctrina hooks but not the secret guard, or guards fewer tools than this CLI does, the system shall warn naming the settings file and `doctrina upgrade --write`, which merges only the guard's entries in and keeps every other hook.
- When an agent's hook call writes — by an edit tool, or by a shell line whose verb is not a read — to a file that configures the guard or the gates (the agents' hook settings in the project or the home, .doctrina/config.json, .doctrina/verify.json, .git/hooks, .husky), the system shall answer ask, so the person decides; reading those files shall stay allowed.
- When an agent's hook call runs a shell line that leaves the machine — git push, gh pr create or merge, gh release create, npm, pnpm or yarn publish, or a command prefix listed in guard.outbound — the system shall allow it only when no change is open and the last `doctrina verify` passed on the code as it is now, and otherwise answer ask naming what is missing: the open changes, an undeclared gate, a verify that never ran or failed, or code changed since it was green.
- When guard.packs names br, doctrina guard scan shall report a CPF or a CNPJ only when its check digits hold, and a phone with +55 or an area code in parentheses, as personal data.
- When an agent reads, searches or names in a command a file under guard.data, the guard hook shall ask the person, naming doctrina guard fixture for that file; a synthetic copy is exempt only while its content is what doctrina guard fixture recorded in the git directory, or what a person recorded with --trust in an interactive terminal.
- When doctrina guard scan reports a secret, its hint shall name the placeholder words a test's fake value can carry.
- When `doctrina close`, `change archive` or (for the approval) `change apply` meets a person's decision still pending — the approval or review of a high-risk change, a confirmed finding, a stopped task — the system shall refuse with or without `--force`; `--force --reason` in an interactive terminal shall record an exception for that plan in receipts.json, the ledger and the dossier.
- When `doctrina close --force` goes past a failing task or a blocking scope, the ledger and the dossier shall say so.
- When a change's delta itself declares `Risk: high`, the system shall ask for the approval before applying it, as for a capability already high-risk.
- When the risk of a high-risk capability is lowered, `doctrina spec set` shall do it only in an interactive terminal, and the guard hook shall deny the command to an agent and ask before an edit that takes the header out.
- When a shell line removes, moves or overwrites a folder that holds a file configuring the guard or the gates, the guard hook shall ask the person.
- When a recursive search, or a Grep in a named folder, reaches a protected or a data file, the guard hook shall ask, naming the file and how to leave it out.
- When the doctrina an installed guard hook runs has no guard command, the hook shall ask the person on each call, naming the command that updates it, in sh, cmd and PowerShell alike.
- When `doctrina doctor` runs on a project with the guard hook installed, the system shall send a harmless call to the doctrina the hook runs, and shall warn with the update command when no decision comes back; a hook of the earlier form is named with `doctrina upgrade --write`, which replaces it in place.
- When `doctrina upgrade --write` finds a secret-guard wrapper that does not answer a doctrina that fails to start, the system shall replace it with the one this CLI writes.

### State-driven

### Unwanted-behavior (must-not)

- If a check declares a timeout that is not a number of seconds above 0, then the system shall not run any check, and shall exit with the usage class naming the check.
- If guard.packs names a pack that does not exist, then the guard configuration shall report an error and shall not drop it in silence.
- If a secret-shaped value carries FAKE, DUMMY, EXAMPLE, PLACEHOLDER or CHANGEME, then doctrina guard scan shall not report it as a secret.
- If a file is only named as a fixture, then the guard hook shall not exempt it from guard.data.
- If the first row of a data file holds a number, a date or personal data, then doctrina guard profile and doctrina guard fixture shall not read it as field names.
- If a high-risk change has no valid approval, then its dossier shall not say none was required.
- If an agent's close, archive or apply carries --force and --reason, then the guard hook shall not let it run.
- If a name stands in a pattern, a message, the text of a heredoc or a question about whether it exists, then the guard hook shall not take it for a file the command opens.
- If the `doctrina` an installed secret-guard hook runs does not start or exits with anything but 0, then the system shall not exit the hook with anything but 0, which an agent reads as an errored hook and denies every tool call: it shall answer with a question to the person naming the exit and the install line.
- If the guard hook throws before it decides, then the system shall not exit the hook with a failure, which an agent reads as an errored hook: it shall ask the person, naming the error's message, and exit 0.

### Optional

## Acceptance criteria

1. [verified] A check whose child and grandchild never exit is killed after its timeout and reported HANG while the next check runs; a timeout of "5m" is refused with the usage class; `verify --init` writes timeout 300 on each seeded check — verified by `packages/doctrina-cli/test/um-check-que-trava-e-morto.test.js`.
2. [verified] the scan finds an AWS key, an AWS secret under a prefixed name, a GitHub and a Stripe token and a password in a URL without showing a character of them, and skips placeholders; the hook denies .env by path, glob, @-file and cp, ~/.ssh and ~/.aws, and a written Stripe key, and allows .env.example and ordinary work; the claude adapter installs the hook and verify --init seeds the scan — verified by `packages/doctrina-cli/test/o-guarda-barra-segredo-e-zona.test.js`
3. [verified] PowerShell reads of .env (backslash path, -Path:.env), a Grep in or filtered to .env and a Glob of *.pem are denied while ls *, a Glob of **/* and a Grep of *.js pass; the adapter's matcher equals the guarded tools; init, contract new, verify --init and guard scan run green and the guard key is not reported unknown; doctor names a settings file without the guard and upgrade --write merges it in keeping the person's hooks and widens a narrow matcher — verified by `packages/doctrina-cli/test/o-guarda-nao-tem-porta-dos-fundos.test.js`
4. [verified] Writes to hook settings (project and home), verify.json and git hooks by edit tool or shell line ask while reads and ordinary writes pass; escaped, quoted, bracketed, variable and nested-shell reads of .env are denied; an unreadable payload is allowed by default and denied in strict mode; the log holds kinds and zones without the command or content and guard log reads it; a malformed guard suite is refused and the attack suite passes at 100% — verified by `packages/doctrina-cli/test/o-guarda-nao-se-deixa-desligar.test.js`
5. [verified] With no gate, with verify never run, with code changed since a green verify and with an open change a push, a pull request and a publish ask and name the cause; a clean state allows them, reading the repository is never asked, and a guard.outbound prefix asks too — verified by `packages/doctrina-cli/test/nada-sai-sem-estar-verde.test.js`
6. CPF and CNPJ check digits decide a finding, verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
7. [verified] the hook asks before a data file is read, lets through the copy the command wrote, and asks again when real records are saved under that name; --trust is refused off a terminal — verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
8. [verified] profile prints no value and marks an unrecognised name as unclassified; the copy of a CSV, a TSV, a JSON, a JSONL and a text with names, addresses, balances, dates and notes holds none of the originals, its fakes pass their checks, and the same seed gives the same copy — verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
9. a fake value that says so passes and the hint names the words, verified by `packages/doctrina-cli/test/o-segredo-falso-diz-que-e.test.js`
10. [verified] --keep copies a field with its recognised personal data replaced and refuses a name the file does not have; a first row that is a record is replaced — verified by `packages/doctrina-cli/test/o-guarda-conhece-dado-pessoal.test.js`
11. [verified] Close, apply and archive refuse an unapproved high-risk change with and without --force, as they refuse a finding confirmed or not run and a stopped task; the exception falls when the plan changes, and the ledger and dossier tell what was forced past — verified by `packages/doctrina-cli/test/a-decisao-da-pessoa-nao-se-forca.test.js`
12. [verified] Off a terminal `spec set --risk normal` on a high-risk capability exits 3 and writes nothing; a header edited by hand keeps the approval required until it is committed; the hook denies the command and asks before the edit — verified by `packages/doctrina-cli/test/o-risco-nao-desce-sozinho.test.js`
13. [verified] Over 30 wrapped pushes, pull requests and publishes ask; removing or overwriting .claude, .doctrina or .git asks; grep -r over a folder with a .env or a data file asks and an --exclude passes; .env is denied by 20 other ways to open it; over 70 ordinary commands pass — verified by `packages/doctrina-cli/test/o-guarda-le-a-linha-como-o-shell.test.js`
14. [verified] with an older doctrina first on the PATH the claude and the cursor hook exit 0 and ask, naming the update, and with a current one they deny .env; doctor tells the two apart by the answer; an earlier hook is replaced once and a person's wrapper stays — verified by `packages/doctrina-cli/test/uma-cli-antiga-nao-trava-o-agente.test.js`
15. [verified] the redaction replaces every occurrence of a key and leaves a placeholder key — verified by `packages/doctrina-cli/test/a-chave-do-pedido-nao-vai-para-a-change.test.js`
16. [verified] a hook whose doctrina fails or is missing asks and exits 0; Copilot's view of .env is denied in both payload shapes; upgrade --write replaces the 0.29 wrapper — verified by `packages/doctrina-cli/test/o-hook-nao-trava-o-agente.test.js`
17. [verified] a guard that throws asks with its error and exits 0; doctor prints what a failing hook said and asks a current CLI for its error, not an update — verified by `packages/doctrina-cli/test/o-guard-que-falha-diz-por-que.test.js`

## Out of scope for this spec

- The gates that judge a change's evidence and the drivers that sequence them — the `gates` spec.
