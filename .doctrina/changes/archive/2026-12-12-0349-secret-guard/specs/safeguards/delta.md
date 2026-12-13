# Spec Delta — capability: safeguards

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/safeguards/spec.md`

<!--
For ADDED: include the full new spec body below. On apply, the body is
written verbatim to the target path.

For MODIFIED: prefer a fenced `ops` block — on apply the CLI executes it
against the target spec, all ops or none (ADR 0007). The verbs cover
headers, acceptance criteria, AND the EARS requirement bullets, so a
typical delta applies mechanically end to end, and the prose sections
(Purpose, Out of scope, Maturity) take append-section / replace-section.
A MODIFIED delta with no `ops` block prints a manual-merge pointer.

  ```ops
  set-header Implementation: verified — durable adapter (`src/db.ts`)
  bump-version minor
  set-criterion 1: verified
  append-criterion [verified] new signal — verified by `test/x.test.ts`
  append-criterion [unverified] a signal no test proves yet
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
  extend-requirement ubiquitous 3: `/v1/export`
  replace-criterion 3: [unverified] the signal, reworded in place
  append-section Out of scope: - refunds to a card
  replace-section Purpose: Takes payments and refunds them.
  ```

Requirement sections: ubiquitous | event | state | unwanted | optional.
To take one out: `remove-requirement <section> <n>` / `remove-criterion <n>`
(the criteria after it renumber; write removals highest number first).
append-* ops resolve numbering/position at APPLY time, so several open
changes appending to the same spec never collide on numbers — order of
application decides.

For REMOVED: the body may be empty; on apply, the target spec file is
deleted and the capability is recorded in the change archive only.
-->

---

<!-- delta body below -->

```ops
append-requirement event: When `doctrina guard scan` runs, the system shall scan the files git would commit (tracked and unignored), or a text, and report a private key, an AWS, GitHub, Slack or Stripe token, a JWT, a credential in a URL, or a password or key assigned in code under any name as an error (exit 1), and an e-mail address or a home path with a user name as a warning, showing the public prefix of a token format and the length, never a character of the secret, and not reporting a value that is plainly a placeholder.
append-requirement event: When an agent's pre-tool-use hook calls `doctrina guard hook`, the system shall deny reading, writing or naming in a shell command a protected zone — by default .env and .env.* (not .env.example), key files, .npmrc, .netrc and ~/.ssh, ~/.aws, ~/.gnupg and the cloud CLIs' credentials, plus the project's guard.zones — and an edit or command carrying a secret, answering in the claude or cursor format, allowing a payload it cannot read, and loading node's own modules only.
append-requirement ubiquitous: The claude and cursor adapters shall install the guard hook in the agent's settings, and `verify --init` shall seed `guard scan` as the secrets check, so that a project has both without opting in.
append-criterion [verified] the scan finds an AWS key, an AWS secret under a prefixed name, a GitHub and a Stripe token and a password in a URL without showing a character of them, and skips placeholders; the hook denies .env by path, glob, @-file and cp, ~/.ssh and ~/.aws, and a written Stripe key, and allows .env.example and ordinary work; the claude adapter installs the hook and verify --init seeds the scan — verified by `packages/doctrina-cli/test/o-guarda-barra-segredo-e-zona.test.js`
bump-version minor
```
