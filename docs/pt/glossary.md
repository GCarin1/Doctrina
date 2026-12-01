# Glossário

> Tradução da [versão em inglês](../en/glossary.md). O inglês é a
> fonte de verdade; este arquivo o segue.

Definições curtas dos termos que Doctrina usa. Fontes linkadas
quando não-óbvias.

## Adapter

Um arquivo-ponteiro fino instalado por
`doctrina init --agent <nome>` que direciona um agente que
prefere outro nome de arquivo (como `CLAUDE.md` do Claude Code
ou `.cursor/rules/*.mdc` do Cursor) ao `AGENTS.md` canônico.
Adapters não carregam regras próprias e têm cap de 30 linhas.

## ADR — Architecture Decision Record

Documento curto (uma a duas páginas) que registra uma única
decisão arquiteturalmente significativa: título, status, contexto,
decisão, alternativas, consequências. Doctrina usa o
[formato Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
e as extensões [MADR](https://adr.github.io/madr/) para
alternativas explícitas. Uma vez `Status: accepted`, um ADR é
imutável exceto pelos headers `Status:` e `Superseded by:`.

## AGENTS.md

Um padrão aberto para o arquivo de fonte-de-verdade operacional
na raiz de um projeto. Introduzido pela OpenAI em agosto/2025,
doado à Linux Foundation's Agentic AI Foundation em
dezembro/2025. Adotado por Codex, Cursor, Claude Code (via
import de `CLAUDE.md`), Copilot, Devin, Gemini CLI e mais de
60.000 projetos open source. Doctrina constrói sobre esse padrão em vez de inventar
o próprio (ADR 0001).

## Apply

A ação de fazer merge dos deltas de spec de um change nas specs
afetadas. Deltas ADDED escrevem um arquivo de spec novo. Deltas
REMOVED deletam um arquivo. Deltas MODIFIED são aplicados
mecanicamente pelo bloco `ops`, todas as ops ou nenhuma (ADR 0007); um
sem bloco `ops` imprime um ponteiro de merge manual.

## Archive

O ato de mover uma pasta de change aplicado de
`.doctrina/changes/<id>/` para
`.doctrina/changes/archive/YYYY-MM-DD-<id>/`. Changes arquivados
viram memória episódica e saem do caminho de leitura padrão do
agente.

## Brownfield

Um projeto onde Doctrina é introduzido num codebase existente
com testes rodando, usuários reais e convenções existentes.
Contraste com greenfield. OpenSpec se chama "brownfield-first";
Doctrina herda essa postura.

## Capability

A unidade de verdade num conjunto de specs do Doctrina. Uma
capability é uma fatia coerente de comportamento de sistema
("billing", "authentication", "search") e tem exatamente um
`spec.md` em qualquer momento. O slug de capability deve casar
com `[a-z][a-z0-9-]*`.

## Change

Uma unidade de trabalho. Vive em `.doctrina/changes/<id>/`
enquanto ativo e em
`.doctrina/changes/archive/YYYY-MM-DD-<id>/` depois de aplicado.
Contém `proposal.md`, `tasks.md`, `design.md` e zero ou mais
deltas em `specs/<capability>/delta.md`.

## CLAUDE.md

O arquivo que Claude Code lê automaticamente ao iniciar num
projeto. O adapter de Claude no Doctrina é um `CLAUDE.md` fino
que `@`-importa `AGENTS.md`.

## Delivery (entrega)

Um item de trabalho que atravessa repositórios — uma história, uma tela,
uma correção — guardado em `deliveries/` do workspace. Cada repositório
roteado carrega uma change para ela; o estado dela é lido dessas changes.
Veja [end-to-end-flow.md](end-to-end-flow.md).

## Delta

Uma mudança de spec empacotada dentro de uma pasta de change.
Carrega um header `Operation:` (`ADDED`, `MODIFIED` ou `REMOVED`)
e um caminho de spec alvo. O `doctrina change apply` (e o `doctrina
close`) aplica os três automaticamente — um MODIFIED pelo bloco `ops`;
só um escrito sem bloco `ops` precisa de merge humano.

## Dogfooding

Usar uma ferramenta para construir a ferramenta. O próprio repo do
Doctrina é construído usando Doctrina desde o commit 1 — todo
commit reflete um exercício real do workflow.

## EARS — Easy Approach to Requirements Syntax

Uma gramática pequena para escrever requisitos em cinco formas:
ubiquitous (`the system shall...`), event-driven (`when X, the
system shall...`), state-driven (`while X, the system shall...`),
unwanted-behaviour (`the system shall not...`) e optional
(`where X, the system may...`). Templates de spec do Doctrina
usam cabeçalhos EARS. O `validate` também lê as formas em português
(`o sistema deve…`, `quando X…`, `enquanto X…`, `não deve…`,
`onde X, o sistema pode…`), com avisos na `language` do projeto.

## Executor

Um subagente que implementa um cartão de tarefa num repositório, verifica,
marca e reporta. Ele nunca abre, fecha nem arquiva uma change.

## Greenfield

Um projeto construído do zero com Doctrina desde o dia um.
Contraste com brownfield. A maioria dos frameworks SDD brilha em
greenfield e sofre em brownfield; Doctrina mira ambos.

## Guard (guarda)

O hook de pré-chamada que o workspace instala no agente: toda chamada MCP
recebe allow, deny ou ask a partir do acesso que o workspace declara para
aquela ferramenta — só leitura, a menos que declarado o contrário.

## Index

`.doctrina/index.json`. O único arquivo JSON que cataloga todo
artefato (specs, decisions, changes abertos, archive) com id,
caminho, status, versão e datas. Lido pelo `doctrina validate`.

## MADR

Um template moderno de ADR que estende o original de Nygard com
alternativas explícitas. O `decision.md.template` do Doctrina é
MADR-adjacente.

## Materialise

Usado neste codebase para significar "escrever o corpo do delta
no caminho da spec alvo durante o apply". Uma spec materializada
é a verdade ativa produzida por um delta ADDED.

## Memória (episódica, semântica, procedural)

A literatura de memória de agentes
([CoALA](https://arxiv.org/abs/2309.02427) e trabalhos de follow-up
de Princeton) divide conhecimento durável em três tipos:

- **Memória episódica** — o log do que aconteceu. Em Doctrina, as
  pastas de change arquivadas em `.doctrina/changes/archive/` são
  episódicas.
- **Memória semântica** — o que é verdade agora. Em Doctrina, as
  specs de capability sob `.doctrina/specs/` são semânticas, e os
  ADRs accepted sob `.doctrina/decisions/` são decisões semânticas.
- **Memória procedural** — como agir. Em Doctrina, o `AGENTS.md` e
  os adapters por agente são procedurais.

O que diferencia "lembrar" de "aprender" é o passo de consolidação:
experiências episódicas repetidas viram memória semântica (um
gotcha recorrente vira requisito de spec, uma escolha de design
recorrente vira ADR). Sem essa disciplina de consolidação, memória
episódica só acumula. Este é o modo de falha que o ADR 0003 cita
ao adiar a pasta `memory/`.

## Orchestrator

O componente que coordena as fases do workflow. O orquestrador de
referência do Doctrina é um planejador (ADR 0030, que substitui o
ADR 0004): ele lê, roteia, escreve os cartões e fecha; executores
implementam um cartão por vez; um escritor por repositório.
Subagentes só de leitura podem se espalhar à vontade. Veja [multi-agent.md](multi-agent.md) para o
modelo operacional.

## Planner (planejador)

A sessão do agente aberta no workspace. Ela lê o trabalho, roteia, escreve
as changes e os cartões, delega, revisa e fecha.

## Propose

O ato de abrir um change com `doctrina change new`. O change
começa com `Status: proposed`. Um proposal vira `applied` só
quando `doctrina change apply` termina sem erros e sem nenhum delta
MODIFIED para mesclar à mão.

## Shadow project (projeto sombra)

Um repositório que não pode carregar `.doctrina/`. Os artefatos dele moram
no workspace e são ligados nele, escondidos do git dele pelo
`.git/info/exclude`.

## Skill

`.doctrina/skills/<slug>.md`. Memória procedural on-demand: um
arquivo curto e especializado "como fazer X bem" que um agente
carrega só quando uma tarefa específica casa. Frontmatter
carrega campos `name`, `description` e `when` para que agentes
decidam barato se carregam o corpo completo. Complementa o
`AGENTS.md` (procedural-always) sem substituir. Veja
[skills.md](skills.md) para design e semântica de loading
por agente.

## Spec

`.doctrina/specs/<capability>/spec.md`. A descrição canônica de
como uma capability funciona hoje. Usa EARS para requisitos.
Atualizada aplicando deltas, nunca editada freehand fora do
workflow de change.

## Spec-driven development (SDD)

Uma disciplina de desenvolvimento em que especificações são a
fonte de verdade e código é um artefato secundário gerado ou
verificado. Mapeado em detalhe por Spec Kit, OpenSpec, Kiro,
BMAD e muitos outros. Doctrina é uma síntese das lições desse
corpo de trabalho.

## Supersede

O ato de substituir um ADR aceito com um novo ADR. O ADR antigo
mantém o corpo e ganha `superseded by NNNN` no header `Status:`.
O novo ADR carrega `Supersedes: <antigo>`. Os dois são linkados
bidireccionalmente.

## Task card (cartão de tarefa)

Uma tarefa de uma change, impressa pelo `doctrina change card` com tudo de
que um executor precisa para fazê-la sozinho: a tarefa e as linhas
`Files:`, `Requirement:` e `Verify:`, o Why da change, a história da
entrega, o que o delta da change faz na spec, a spec recortada para a
tarefa e as decisões que a vinculam.

## Validate

`doctrina validate`. Roda checagens de schema e estrutura contra
a árvore `.doctrina/`. Sai 0 sem erros. Pensado para pre-commit
hooks.

## Workspace

Um repositório git privado que registra os repositórios que o trabalho
toca, o que cada um é e de quem depende, as ferramentas que o trabalho usa
e os artefatos de todo projeto sombra. Veja [workspace.md](workspace.md).
