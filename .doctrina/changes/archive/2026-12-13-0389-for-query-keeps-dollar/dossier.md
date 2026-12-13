# Dossier — 0389-for-query-keeps-dollar

**The suggested context command keeps the request intact** · lane product

**Why.** Dogfood 8, item 19. Two comparison runs pasted the playbook's `doctrina context pagamento --for "… de R 2,00" --concat`: the request said R$ 2,00. Change 0235 stripped `$`, backticks and quotes so that nothing in a request ran inside the double quotes; single quotes do that and keep the text.

## What changed

- authoring: When the work playbook prints the context command for a request, it shall quote the request for the shell instead of removing characters from it.

## How it is known to work

- no criterion was proven by this change

| Task | Proven by | Runs |
|---|---|---|
| 1. Quote instead of strip | `node --test packages/doctrina-cli/test/o-comando-sugerido-guarda-o-cifrao.test.js packages/doctrina-cli/test/o-prime-entrega-o-comando-de-leitura.test.js packages/doctrina-cli/test/playbooks.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/work.js
- packages/doctrina-cli/src/lib/views.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- .doctrina/templates/playbooks/work.md.template
- packages/doctrina-cli/templates/playbooks/work.md.template
- .doctrina/templates/README.md
- packages/doctrina-cli/templates/README.md
- packages/doctrina-cli/test/o-comando-sugerido-guarda-o-cifrao.test.js
- packages/doctrina-cli/test/o-prime-entrega-o-comando-de-leitura.test.js
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
