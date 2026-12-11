# ADR 0033 — The guard answers before the tool runs

- **Status:** accepted
- **Date:** 2026-12-11
- **Deciders:** doctrina maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** —
- **Landed:** 2026-12-11 — `packages/doctrina-cli/src/lib/guard.js`, `packages/doctrina-cli/src/lib/agent-hooks.js`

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

ADR 0030 made a change's scope a human's approval and the close its
check. The close runs at the end: by then a credentials file has been
read into the session, a file outside the scope written, or `doctrina
change approve` run by the agent itself with `--confirm`. Agents that
support pre-tool-use hooks can ask a command before each call.

## Decision

`doctrina guard hook` answers an agent's pre-tool-use call before it
runs. It denies a read or write of a protected zone (config
`guard.zones`), a write outside the scope of a `plan` or `bounded`
change, a command outside a `bounded` change's `commands:` unless it is
read-only, an edit or command carrying a secret, and `doctrina change
approve|unblock|waive` in every case. A payload it cannot read is
refused: the guard fails closed. `doctrina hooks install --agent` merges
the hook into the agent's settings. The same decision function serves
`guard check`, so a person checking a path by hand gets the agent's
answer. `guard scan` finds secrets (error) and
personal data and home paths (warning) in files and text, with masked
excerpts.

## Alternatives considered

1. Leaving enforcement to the close: rejected, it cannot undo a read.
2. Failing open on an unreadable payload: rejected, a guard that lets
   through what it cannot parse is bypassed by a format change.

## Consequences

**Positive**

- Scope, zones and human acts hold during the work, not only at its end.

**Negative**

- An agent with no hook support is held only by the close.
- Pattern matching flags fixtures that look like secrets; `guard.allow`
  is the release valve, and every entry in it is a path nobody scans.

**Neutral**

- The hook needs `doctrina` on the PATH of the agent's shell.
