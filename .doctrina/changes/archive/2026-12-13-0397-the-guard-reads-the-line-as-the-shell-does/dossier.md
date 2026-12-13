# Dossier — 0397-the-guard-reads-the-line-as-the-shell-does

**The guard reads the line as the shell does** · lane product

**Why.** The hook cut a command at every space, semicolon and newline and asked of each piece whether it named a file. It was wrong both ways. A push behind `git -C`, inside `sh -c` or in a Python call went out unasked, nothing asked before the folder that installs the hook was removed, and a recursive grep printed the `.env`. And it refused ordinary work: a `sed` pattern, a commit message that mentions a file, documentation written through a heredoc. This session alone was stopped four times by the second kind, and a guard that stops ordinary work is one people switch off.

## What changed

- safeguards: The guard hook shall read a shell line as its commands, quotes, redirects, heredocs, substitutions and pipes, and shall decide the program a wrapper, a nested shell or an interpreter's string starts as it decides that program on its own.
- safeguards: When a shell line removes, moves or overwrites a folder that holds a file configuring the guard or the gates, the guard hook shall ask the person.
- safeguards: When a recursive search, or a Grep in a named folder, reaches a protected or a data file, the guard hook shall ask, naming the file and how to leave it out.
- safeguards: If a name stands in a pattern, a message, the text of a heredoc or a question about whether it exists, then the guard hook shall not take it for a file the command opens.

## How it is known to work

- safeguards: Over 30 wrapped pushes, pull requests and publishes ask; removing or overwriting .claude, .doctrina or .git asks; grep -r over a folder with a .env or a data file asks and an --exclude passes; .env is denied by 20 other ways to open it; over 70 ordinary commands pass — `packages/doctrina-cli/test/o-guarda-le-a-linha-como-o-shell.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. read the line and decide from it | `node --test packages/doctrina-cli/test/o-guarda-le-a-linha-como-o-shell.test.js packages/doctrina-cli/test/o-guarda-barra-segredo-e-zona.test.js packages/doctrina-cli/test/o-guarda-nao-se-deixa-desligar.test.js packages/doctrina-cli/test/nada-sai-sem-estar-verde.test.js` | 1 |
| 2. the attack suite holds every case | `node packages/doctrina-cli/src/index.js eval` | 1 |
| 3. document it | `node scripts/check-docs.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/shell-line.js
- packages/doctrina-cli/src/lib/secret-guard.js
- packages/doctrina-cli/test/o-guarda-le-a-linha-como-o-shell.test.js
- .doctrina/evals/guard-attacks.json
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
