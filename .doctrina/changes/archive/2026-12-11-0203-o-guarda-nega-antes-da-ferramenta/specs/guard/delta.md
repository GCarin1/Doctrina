# Spec Delta — capability: guard

**Operation:** ADDED
**Target spec on apply:** `.doctrina/specs/guard/spec.md`

---

# Spec — Guard: Secrets, Personal Data and Protected Zones

**Capability:** guard
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Source:** `packages/doctrina-cli/src/commands/guard.js`, `packages/doctrina-cli/src/lib/{guard,agent-hooks}.js`
**Last updated:** 2026-12-11
**Version:** 0.1.0

## Purpose

Define what the CLI refuses before it happens: a secret written into a
file or a message, personal data published by accident, a protected zone
read by an agent, a write or a command outside what a human approved, and
an agent running an act reserved to a person. The close checks a change
after the work; the guard answers each tool call before it runs.

## Requirements (EARS)

### Ubiquitous

- The system shall treat a private key block, a cloud access key, a chat or code-host token, a JWT, and a password or API key assigned a literal as secrets, and an e-mail address or a home path carrying a user name as warnings.
- The system shall add the regular expressions under `guard.secrets`, `guard.pii` and `guard.paths` in `.doctrina/config.json` to the built-in patterns, skip files matching `guard.allow`, and treat paths matching `guard.zones` as protected.
- The system shall mask every excerpt it reports, so a finding never repeats the value it found.

### Event-driven

- When `doctrina guard scan` runs, the system shall read every tracked and unignored file, or the named paths, skip binary files and files over 1 MiB, and exit 1 on a secret and 0 on warnings alone.
- When `doctrina guard scan` runs with `--text "<text>"` or `--stdin`, the system shall scan that text instead of files, with the same patterns and exit codes.
- When `doctrina guard check <path>` runs, the system shall exit 1 for a path in a protected zone, and with `--write` for a path outside the write scope of an open change whose Mode is plan or bounded.
- When `doctrina guard hook` receives a pre-tool-use call on stdin, the system shall deny a read or write of a protected zone, a command naming one, a write outside a plan or bounded change's scope, a command outside a bounded change's `commands:` that is not read-only, an edit or command carrying a secret, and `doctrina change approve`, `unblock` or `waive`, answering in the format `--agent` names.
- When `doctrina hooks install --agent <claude|cursor>` runs, the system shall merge an entry running `doctrina guard hook --agent <name>` into `.claude/settings.json` or `.cursor/hooks.json`, keep every other setting, and change nothing when the entry is already there.

### State-driven

- While `--strict` is given to `guard scan`, the system shall exit 1 on warnings as well.

### Unwanted-behavior (must-not)

- If the hook payload is not JSON, the system shall not allow the call, and shall exit with the usage class.
- If a pattern under `guard` is not a valid regular expression, the system shall not skip it silently, and shall exit with the usage class.
- If the agent's settings file is not a JSON object, the system shall not overwrite it.

## Acceptance criteria

The guard capability is spec-compliant when:

1. [verified] Secrets, e-mail addresses and home paths are found and their excerpts masked, and a plain sentence yields nothing — verified by `packages/doctrina-cli/test/o-guarda-nega-antes-da-ferramenta.test.js`.
2. [verified] `guard scan` exits 1 on a secret, 0 on warnings, 1 under `--strict`, skips allow globs, counts config patterns, and `--stdin` and `--text` scan a text — verified by `packages/doctrina-cli/test/o-guarda-nega-antes-da-ferramenta.test.js`.
3. [verified] A malformed pattern in config is a usage error — verified by `packages/doctrina-cli/test/o-guarda-nega-antes-da-ferramenta.test.js`.
4. [verified] The hook denies zones, human acts and secrets in both agents' formats, and fails closed on a payload it cannot read — verified by `packages/doctrina-cli/test/o-guarda-nega-antes-da-ferramenta.test.js`.
5. [verified] In a bounded change the hook allows writes and commands inside the scope, read-only commands and `.doctrina/`, and denies the rest — verified by `packages/doctrina-cli/test/o-guarda-nega-antes-da-ferramenta.test.js`.
6. [verified] `hooks install --agent` merges into existing settings, is idempotent, and refuses a broken file — verified by `packages/doctrina-cli/test/o-guarda-nega-antes-da-ferramenta.test.js`.
