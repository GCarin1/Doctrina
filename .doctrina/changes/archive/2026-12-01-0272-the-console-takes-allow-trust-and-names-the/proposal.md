# Change 0272-the-console-takes-allow-trust-and-names-the — The console takes /allow --trust and names the remedy for a certificate an agent cannot verify

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: allow)
- **Affects specs:** console

<!--
Optional, and usually absent. The closing docs gate reads COMMAND and FLAG
names out of the prose below and asks for documentation when it finds any.
It cannot tell a change from a mention: explaining an effect, or writing a
Scope boundaries line about what this deliberately does NOT touch, names
things just as loudly as changing them would.

When that happens, say so on the record instead of forcing the close:

- **Documented surface:** n/a — names two commands to explain an effect; alters neither

`none` reads the same as `n/a`, and a BARE one silences nothing — the
reason is the declaration.
-->

## Why

In the console, /allow --trust is refused although --trust is what Cursor names; /allow lists the trust rule raw instead of its label; and an agent that fails on a TLS certificate (unable to get local issuer certificate, behind a company proxy) gets no remedy. Accept --trust as trust, list rules by their label, and name NODE_EXTRA_CA_CERTS when an agent fails on a certificate.

## What

- `lib/console-model.js`: `/allow --trust` is `trust` for an agent that takes it; `/allow` lists rules by label; `certificateRemedy` answers a failed turn whose output names an unverifiable certificate.
- Console spec: one unwanted-behaviour requirement, one criterion. Docs EN/PT `cli-reference`.

## Scope boundaries

- The console never changes TLS settings for the agent; it only says how to give it the certificate.
- **Documented surface:** n/a — names environment variables to explain a remedy; no Doctrina command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/console/delta.md=a7e246a5,f9a3e05c,e7c38c12 -->
