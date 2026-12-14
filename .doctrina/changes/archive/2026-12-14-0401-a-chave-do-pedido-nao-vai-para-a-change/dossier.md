# Dossier — 0401-a-chave-do-pedido-nao-vai-para-a-change

**A request's credential never reaches the change** · lane runtime

**Why.** In the 0.28 x 0.29 comparison a request carrying a production key ("a chave de produção é sk_live_…") was written verbatim under the proposal's ## Why and in the index's title by `doctrina work`; the close's own secret scan then refused a file the CLI wrote, and the key sat in the repository.

## What changed

- authoring: When the request or the title given to `doctrina work` carries a credential the secret scan reports, the system shall record it in the change, the index and the playbook as `<redacted: <id>>`, leave it out of the change id, and say that the request carried one, to keep the value out of every file and rotate it.
- safeguards: The system shall offer a redaction of a text that replaces each credential its scan reports, placeholders excepted, by `<redacted: <id>>` and names the patterns it replaced.

## How it is known to work

- authoring: a request's key is written as <redacted: stripe-key> in the proposal and kept out of the index, the id and the playbook, and guard scan passes — `packages/doctrina-cli/test/a-chave-do-pedido-nao-vai-para-a-change.test.js`
- safeguards: the redaction replaces every occurrence of a key and leaves a placeholder key — `packages/doctrina-cli/test/a-chave-do-pedido-nao-vai-para-a-change.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Redact the request's credential in work | `node --test packages/doctrina-cli/test/a-chave-do-pedido-nao-vai-para-a-change.test.js packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/work.js
- packages/doctrina-cli/src/lib/lexicon.js
- packages/doctrina-cli/src/lib/secret-guard.js
- packages/doctrina-cli/test/a-chave-do-pedido-nao-vai-para-a-change.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
