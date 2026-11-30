# Adapters

> Tradução da [versão em inglês](../en/adapters.md). O inglês é a
> fonte de verdade; este arquivo o segue.

Doctrina é AGENTS.md-nativo. Adapters são arquivos-ponteiro finos
que permitem que agentes esperando outro nome de arquivo (Claude
Code, Cursor) encontrem o `AGENTS.md` canônico automaticamente.
Adapters nunca duplicam o conteúdo do `AGENTS.md`; eles
referenciam.

## Por que adapters finos

ADR 0001 faz do AGENTS.md a única fonte de verdade. Arquivos por
agente existem só porque alguns agentes pré-carregam um caminho
específico (`CLAUDE.md`, `.cursor/rules/*.mdc`). O adapter é a
menor ponte possível entre esse pré-carregamento e o `AGENTS.md`.

Três propriedades de todo adapter neste projeto:

- Abaixo de 30 linhas (`doctrina validate` exige).
- Um trabalho só: direcionar o agente ao `AGENTS.md`.
- Nenhuma regra própria. Se uma regra pertence a algum lugar, ela
  pertence ao `AGENTS.md` e é lida uma vez.

## Claude Code

`doctrina init --agent claude` escreve `CLAUDE.md` na raiz:

```
# CLAUDE.md — <project>

This project uses the open AGENTS.md standard as the single source of
truth for agent-readable rules. The canonical file is at the
repository root; this CLAUDE.md is a thin pointer so Claude Code's
auto-loading picks it up.

@AGENTS.md

The Doctrina framework artifacts (specs, decisions, changes) live
under .doctrina/. Read order is documented in AGENTS.md.
```

A linha `@AGENTS.md` usa a diretiva de import `@file` do Claude
Code. Claude Code lê `CLAUDE.md` automaticamente ao iniciar em um
projeto e segue o import. Da perspectiva do Claude, o contexto
canônico é o `AGENTS.md`.

### Slash commands nativos

O adapter `claude` também instala `.claude/commands/doctrina-*.md`,
expondo o fluxo principal como slash commands nativos do Claude Code,
para que o agente não precise "saber" que deve chamar a CLI:

| Comando | Roda |
|---------|------|
| `/doctrina-onboard` | `doctrina onboard`: o ciclo inteiro uma vez, guiado, parando em cada ASK |
| `/doctrina-work <prompt>` | `doctrina work` + conduz a mudança pelos gates |
| `/doctrina-next` | `doctrina next` / `doctrina status` e age no item prioritário |
| `/doctrina-context [cap]` | `doctrina context --concat` (o pacote de leitura) |
| `/doctrina-status` | painel de saúde `doctrina status` |
| `/doctrina-why <cap>` | cadeia de proveniência `doctrina why` |

Cada um é um prompt fino que chama a CLI e repassa a saída: a CLI é a fonte de verdade.

## OpenAI Codex CLI

`doctrina init --agent codex` não instala **nada**. O OpenAI Codex
CLI é uma das implementações de referência da spec AGENTS.md e lê
`AGENTS.md` nativamente. Um adapter só adicionaria superfície de
drift.

O diretório `adapters/codex/` existe no inventário de templates
para simetria de estrutura entre agentes suportados, e para que
futuras affordances específicas do Codex (definições de subagentes
custom, por exemplo) tenham um lugar óbvio.

## Cursor

`doctrina init --agent cursor` escreve
`.cursor/rules/00-doctrina.mdc`:

```
---
description: Doctrina — the change cycle, every turn; the full rules are in AGENTS.md
alwaysApply: true
---

# Doctrina

The canonical rules and command surface are in `../../AGENTS.md` — read it
first. The change cycle applies to every request, whether or not it names
Doctrina:

- A request that changes behaviour is a change, opened BEFORE code is
  edited: `doctrina work "<request>"`. One change per activity asked for.
- An edit that changes nothing a spec says (a typo, a comment, a fix
  restoring what it states) needs none: edit, `doctrina verify`, commit.
- The first sentence to the human names the change id.
- Read with `doctrina context <cap> --for "<task>" --concat`; `doctrina
  prime` is the project's state, not the spec.
- Project skills are in `.agents/skills/` (generated from `.doctrina/skills/`).
- Finish with `doctrina close <id>` and repeat the archive path it prints.

Do not add rules here: this file carries only the cycle, because Cursor's
per-prompt hook cannot; everything else belongs in AGENTS.md.
```

O `alwaysApply: true` faz o Cursor incluir esta regra em toda requisição. Ela
era só um ponteiro; uma review de campo achou que, sem o nome do framework no
pedido, o pedido de código vencia. Como o hook por prompt do Cursor não injeta
contexto, a regra agora carrega o ciclo; o resto fica no AGENTS.md. O adapter
também mescla um `sessionStart` no `.cursor/hooks.json` (`doctrina prime --hook
cursor`, rodado como o Doctrina está instalado — veja o `doctrina doctor`), e o `index rebuild` exporta as skills para `.agents/skills/`.

O Cursor tem quatro modos de regra — Always Apply, Auto-Attached (globs),
Agent-Requested (descrição) e Manual (`@nome`). O Doctrina usa só o Always
Apply, porque o ciclo precisa alcançar toda requisição; os outros três servem
a regras do projeto por cima dele — veja [context-engineering.md](context-engineering.md).

### Skills do core loop

O adapter `cursor` instala também `.cursor/skills/doctrina-*/SKILL.md`: o core
loop (`/doctrina-work`, `-next`, `-context`, `-status`, `-why`, `-onboard`) como skills que
chamam a CLI, com `disable-model-invocation: true` (rodam quando chamadas com
`/`) — a doc do Cursor descreve skills, não `.cursor/commands/`. `doctrina
upgrade --write` (ou `adapter add cursor`) grava as skills num projeto antigo e
remove cada `.cursor/commands/doctrina-*.md` intacto (um editado é mantido e
nomeado); numa sombra, elas vão para a sombra e são ligadas ao repositório.

## AGENTS.md aninhado (uma raiz, muitos subsistemas)

Ferramentas AGENTS.md honram uma hierarquia: quando um agente
edita um arquivo, o `AGENTS.md` **mais próximo** (o mais perto
daquele arquivo na árvore de diretórios) tem precedência sobre
qualquer AGENTS.md acima. Para referência, o repositório principal
da OpenAI carrega 88 arquivos `AGENTS.md` aninhados. O pattern
escala.

Doctrina suporta isso diretamente. O `AGENTS.md` raiz carrega as
regras globais; um subsistema pode soltar seu próprio `AGENTS.md`
com overrides path-scoped. Casos de uso:

- Um subsistema que usa linguagem diferente do resto do repo e
  precisa de comandos diferentes de test/lint.
- Uma área legada que deve ser tocada com cuidado extra ("não
  refatorar sem ADR").
- Uma área de alto raio de impacto (auth, billing, migrations)
  que precisa de critérios de "done" mais apertados que o resto.

Mantenha cada arquivo aninhado abaixo do mesmo soft cap de 150
linhas; a hierarquia é para escopo, não para conteúdo total. O CLI
ainda não gera arquivos aninhados por você (`doctrina init`
escreve só o raiz); crie à mão e valide normalmente.

## Adapters adicionais (v0.1)

Mais cinco agentes ship adapters no v0.1, todos seguindo o mesmo
pattern de pointer fino:

| Agente | Arquivo instalado | Detecção |
|--------|-------------------|----------|
| `copilot` | `.github/copilot-instructions.md` | Instruções custom em nível de repositório do GitHub Copilot |
| `gemini` | `GEMINI.md` na raiz do projeto | Gemini CLI nativo |
| `aider` | `CONVENTIONS.md` na raiz do projeto | Contexto read-only depois de ligado: `aider --read CONVENTIONS.md`, ou `read:` no `.aider.conf.yml` |
| `windsurf` | `.windsurfrules` na raiz do projeto | Convenção do arquivo de regras do Windsurf |
| `continue` | `.continue/rules/00-doctrina.md` | Diretório de regras do Continue.dev |

Cada um tem menos de 30 linhas e só roteia o agente para o `AGENTS.md`.
`doctrina init --agent <nome>` aceita qualquer dos 13 slugs (`claude`,
`codex`, `cursor`, `copilot`, `gemini`, `aider`, `windsurf`, `continue`,
`amp`, `devin`, `factory`, `jules`, `kiro`) ou `all` para instalar todos os
adapters. Os últimos cinco, como o `codex`, são AGENTS.md-native e não
instalam arquivo nenhum (veja a próxima seção).

Para LLMs locais (LLaMA, Mistral, Qwen, DeepSeek) e endpoints
cloud não-Anthropic, veja [local-llms.md](local-llms.md) com
receitas de setup que conectam o runtime escolhido através do
Doctrina ao modelo da sua preferência.

## Runtimes AGENTS.md-nativos (sem arquivo de adapter)

Quatro agentes adicionais lêem `AGENTS.md` nativamente conforme
anúncio da Linux Foundation em dezembro/2025.
`doctrina init --agent <nome>` para qualquer um deles não
instala arquivo (mesma postura do `codex`); o diretório sob
`templates/adapters/` existe para que o inventário fique
simétrico e affordances futuras por-agente tenham casa óbvia.

| Slug do agente | Ferramenta |
|----------------|------------|
| `codex` | OpenAI Codex CLI |
| `amp` | Sourcegraph Amp |
| `devin` | Cognition Devin |
| `factory` | Factory AI |
| `jules` | Google Jules |
| `kiro` | Kiro (IDE e CLI) |

Para esses cinco, AGENTS.md sozinho é suficiente. O diretório
de adapter Doctrina existe só para marcar o contrato de
suporte explicitamente.

## Adicionando um adapter a um projeto existente

Use `doctrina adapter add <nome>`. Ele é aditivo: escreve apenas os
arquivos daquele adapter e nunca toca no `AGENTS.md` nem no
`.doctrina/product.md` (ADR 0016).

```
doctrina adapter list          # installed / available / native
doctrina adapter add gemini
doctrina adapter remove gemini
```

O `doctrina init --agent <nome>` instala um adapter enquanto
**esqueletiza um projeto novo**. Num projeto que já existe, use o
`adapter add` — o `init --force` re-esqueletiza, e agora recusa quando o
`AGENTS.md` ou o `product.md` carrega conteúdo que você escreveu.

## Instalando mais de um

```
doctrina init --agent all      # ao esqueletizar um projeto novo
doctrina adapter add claude    # num projeto que já existe
```

Instala todos os adapters numa passada. Não há conflito: cada
agente lê seu próprio arquivo e todos apontam pro mesmo
`AGENTS.md`.

## Adicionando um novo agente

Quando um novo agente de codificação ficar relevante (Copilot
custom instructions, Gemini CLI, Windsurf, etc.), a adição é:

1. Adicione um diretório
   `.doctrina/templates/adapters/<agente>/` contendo o menor
   arquivo-ponteiro possível para esse agente. Mantenha abaixo de
   30 linhas e use só tokens canônicos (`{{AGENTS_MD_PATH}}` é
   geralmente tudo que se precisa).
2. Adicione `<agente>` ao array `SUPPORTED_AGENTS` em
   `packages/doctrina-cli/src/commands/init.js`.
3. Adicione uma linha à tabela de adapters suportados na spec
   `templates` e neste doc.
4. Abra o change com `doctrina change new` e siga o workflow
   normal.

Nenhuma mudança de código core é necessária porque a maquinaria de
adapter caminha pelo diretório genericamente.
