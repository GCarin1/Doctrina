# ADR 0042 — the secret guard is installed by the scaffold and answers before the tool runs

- **Status:** accepted
- **Date:** 2026-12-12
- **Deciders:** maintainer (study of the branch estudo/comparativo-orquestracao)
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/secret-guard.js`, `packages/doctrina-cli/src/commands/guard.js`, `.doctrina/templates/adapters/claude/.claude/settings.json.template`
- **Landed:** —

<!--
Evidence anchors the decision to reality. Once accepted, cite the file(s)
that prove this decision is actually implemented, in backticks, e.g.
"- **Evidence:** `proto/order.proto`, `services/gateway/grpc.ts`".
`doctrina validate` warns when cited evidence is missing on disk (the
decision drifted from the code) or when an accepted ADR cites none. For a
process decision with no code artifact, write "n/a — <why>".

Landed is the non-mutating "this decision is now implemented and verified
here" stamp. Many ADRs are accepted at design time with "Evidence: n/a — no
implementation yet"; once the capability ships, run
"doctrina decision land NNNN `path/to/proof.ts` ..." to record the date and
proof without editing the immutable body. A filled Landed satisfies the
accepted-ADR evidence check.
-->

## Context

A study branch, cut from a `develop` 341 commits behind main, added a
secret guard: a scan, and a hook an agent calls before each tool. A stress
run against it showed the idea pays and the shape did not. Nothing
installed the hook unless a person ran an extra command; no zone was
protected unless a project listed it, so reading `.env` and
`~/.ssh/id_rsa` passed; a Stripe key, an AWS secret under a prefixed name
and a password in a URL went unseen; the report printed the first four
characters of a password; and `curl -d @.env` reached the file. In nine
agent runs the guard engaged in none, because none of the agents knew it
was there.

## Decision

The guard is part of the scaffold a project already runs, not an option
to discover. The claude and cursor adapters write the hook into the
agent's own settings (`PreToolUse`; `beforeReadFile`,
`beforeShellExecution`), and `verify --init` seeds `guard scan` as the
`secrets` check. Credential stores are protected zones by default —
`.env` and `.env.*` but not `.env.example`, key files, `.npmrc`, `.netrc`,
and `~/.ssh`, `~/.aws`, `~/.gnupg` and the cloud CLIs' credentials — and a
project adds its own under `guard.zones`. A report names the public prefix
of a token format and the length, never a character of the secret. The
hook fails open on a payload it cannot read, and loads node's own modules
only, because it answers before every tool call.

## Alternatives considered

- Keep the guard opt-in behind `hooks install --agent` (the branch): the
  stress run showed an opt-in protection is one nobody installs.
- Fail closed when the hook cannot read its payload: one malformed event
  would stop every tool call of the session; the `workspace guard` fails
  closed only where a tool is declared, for the same reason.
- Fold it into `workspace guard`: that one guards MCP calls by declared
  access in a workspace; this one guards files and commands in any
  project. Two doors, two questions.

## Consequences

- Every tool call of an agent through a claude or cursor adapter pays the
  hook, about 40 ms.
- A project whose fixtures carry key-shaped strings lists them under
  `guard.allow`; a value that is plainly a placeholder is already skipped.
- The hook protects what is named, not what is meant: a tool that reads a
  directory (`Grep` over `.`) is not refused. The scan in `verify` is the
  second line, for what reaches a commit.
