# Referência do CLI

> Tradução da [versão em inglês](../en/cli-reference.md). O inglês é a
> fonte de verdade; este arquivo o segue.

Todos os comandos do CLI `doctrina`, com flags e códigos de saída.
Rode `doctrina <comando> --help` para a mesma informação no
terminal.

## Flags globais

| Flag | Efeito |
|------|--------|
| `--help`, `-h` | Imprime a ajuda no topo, ou ajuda por-comando se vier depois de um comando. A ajuda do topo (impressa também por `doctrina` sozinho) abre com por onde começar — `doctrina init`, depois `doctrina next` — e agrupa uma linha por comando sob o momento em que ele é usado (Bootstrap, Orient, Change, Gate, Maintain), o mesmo agrupamento do bloco do AGENTS.md; os nomes depreciados vêm por último, cada um apontando para o substituto. `doctrina help`, `doctrina help <comando>` e `doctrina help <comando> <subcomando>` imprimem o mesmo. Depois de um subcomando (`doctrina change tick --help`) ela imprime só a entrada desse subcomando e a linha que leva à ajuda do comando inteiro (change 0380). |
| `--version`, `-v` | Imprime a versão do pacote. |
| `--debug` | Em erro inesperado, também imprime o stack trace. |

**A posição da flag não importa.** Cada comando declara as flags que
aceita, e o CLI faz duas passadas — a primeira resolve o nome do comando,
a segunda reinterpreta com as flags declaradas por ele. Então
`doctrina change new --chore meu-id "Título"` e
`doctrina change new meu-id "Título" --chore` são idênticos. Um teste
estático garante que toda flag que um comando lê, e toda flag que o
`--help` dele documenta no bloco Options, está declarada — uma flag não
declarada engolia o próximo argumento como valor e reportava um erro
enganoso.

**Um comando de projeto roda na raiz do projeto acima de você.** Rodado
abaixo da raiz — em `apps/desktop` — um comando de projeto roda no
`.doctrina/` mais próximo acima, dentro do mesmo repositório, e diz isso no
stderr (`note: running in <raiz>`). Ele nunca sai do repositório nem passa
de uma raiz de workspace; `init`, `workspace`, `delivery` e `ui` agem onde
são rodados.

**Uma flag não declarada é recusada, nunca ignorada.** O CLI sai 2 (USAGE),
nomeia a flag e sugere a declarada quando é um erro de digitação próximo.
Descartá-la em silêncio era pior que qualquer erro de parse: numa mesma
árvore, `doctrina coverage --strict` saía 1 e `doctrina coverage --stricts`
saía 0 — o gate que o operador pediu nunca rodou, e a execução era
indistinguível de sucesso, então um job de CI com um typo em `--strict`
ficava verde sobre uma árvore que o gate reprovaria. O `--help` continua
imprimindo, mesmo ao lado de um typo.

## Códigos de saída

Um contrato de cinco classes (ADR 0018) — detalhe completo em
[exit-codes.md](exit-codes.md).

| Código | Classe | Significado | O que fazer |
|--------|--------|-------------|-------------|
| 0 | OK | Sucesso (warnings permitidos). | Continue. |
| 1 | GATE | Um gate falhou — o trabalho não está pronto. | Corrija e repita. |
| 2 | USAGE | Comando desconhecido, argumento ausente ou malformado. | Corrija a invocação. |
| 3 | PRECONDITION | O projeto ainda não está preparado para isso. | Rode o comando da linha `hint:`. |
| 4 | ENVIRONMENT | O ambiente não consegue executar. | Pare. |

## Saída legível por máquina (`--json`)

Todo comando aceita `--json`. Junto com o [contrato de códigos de
saída](exit-codes.md), os dois formam a interface de máquina: saída
estruturada mais um status com significado, para que um loop autônomo nunca
precise interpretar inglês.

Todo payload carrega o mesmo envelope:

| Campo | Significado |
|-------|-------------|
| `$schema_version` | A versão do contrato do payload. Hoje `1.0.0`. |
| `command` | A invocação que este payload descreve. |
| `ok` | `true` quando o comando teve sucesso. Derivado do código que o comando retorna, então o payload e o processo nunca discordam. |
| `exit_code` | O status de saída do processo — a classe documentada em [exit-codes.md](exit-codes.md). |
| `deprecated` | **Presente só** quando o nome invocado foi substituído: `{ use, since, why }` — o comando substituto, a versão a partir da qual o nome antigo é legado, e o porquê. Ramifique pela presença da chave. |

Dois níveis de suporte, declarados em vez de escondidos:

- **Estruturado** — `validate`, `status`, `next`, `coverage`, `trace` e
  `delivery status` montam um payload que descreve o resultado, ao lado dos
  campos do envelope. Um que para antes de montá-lo — não é um projeto
  Doctrina, um id desconhecido — ainda responde com o envelope, `ok: false`
  e um campo `error`.
- **Envelope** — todo outro comando devolve sua saída humana como arrays de
  strings `stdout` / `stderr` dentro do envelope, com ANSI removido.
  Ramifique por `ok` e `exit_code`; as linhas estão ali por completude, não
  para parsing.

Um comando sem nada melhor a dizer continua consumível por máquina, e é isso
que torna "`--json` em todo comando" um fato e não uma intenção. Mais
comandos ganham payloads estruturados com o tempo; os campos do envelope não
mudam de forma sem um bump de `$schema_version`.

## `doctrina init`

Esqueletiza `AGENTS.md` e a árvore `.doctrina/` no diretório atual. Num
segundo clone de um repositório que um workspace sombreia, ele recusa
(saída `3`) e nomeia `doctrina workspace attach <nome> --path <aqui>`: o
contexto desse repositório mora no workspace. O `next` e o erro "não é um
projeto Doctrina" dizem o mesmo; `--force` inicializa mesmo assim.

```
doctrina init [opções]
```

| Flag | Padrão | Função |
|------|--------|--------|
| `--project-name <nome>` | basename do cwd | Sobrescreve o nome do projeto nos artefatos. |
| `--project-description <texto>` | vazio (pergunta) | Descrição de uma frase para o `product.md`, sem intake. Sem ela (e sem `--intake`) num terminal, o `init` faz uma pergunta e guarda a resposta como intake. |
| `--surface core\|full` | `core` | Quais comandos o `AGENTS.md` lista. `core` é o ciclo que uma sessão roda — `prime`, `work`, `context`, `close`, `next`, `validate`, `doctor`, `handoff` — com todo outro comando remetido ao `doctrina --help`; `full` lista todos, por momento. A escolha fica em `"surface"` no `.doctrina/config.json`; mude lá e rode `doctrina upgrade --write`. Um projeto cuja config não tem a chave `surface` mantém a lista inteira. |
| `--preset <dir>` | nenhum | Aplica o preset de uma organização sobre o scaffold: uma pasta com `preset.json` e, opcionalmente, `templates/`, `decisions/`, `skills/` e `verify.json`. O `surface` dele é o padrão quando `--surface` não nomeia nenhum. Para um projeto que já existe: `doctrina upgrade --preset <dir>`. Uma pasta que não é um preset sai com `2` sem criar nada. |
| `--agent <nome>` | nenhum | Instala o adapter para um dos 13 agentes suportados (`claude`, `codex`, `cursor`, `copilot`, `gemini`, `aider`, `windsurf`, `continue`, `amp`, `devin`, `factory`, `jules`, `kiro`) ou `all`. Agentes AGENTS.md-native (`codex`, `amp`, `devin`, `factory`, `jules`) não instalam arquivo. |
| `--from <path>` | nenhum | Diretório local de conventions; faz fold do `AGENTS.md` e do `.doctrina/product.md` (quando presentes) no novo projeto antes do scaffold. Só caminhos de filesystem — sem URLs. |
| `--intake <file>` | nenhum | Descrição completa do projeto; armazenada literalmente em `.doctrina/intake.md`, usada para derivar a descrição de uma linha quando `--project-description` está ausente, e o playbook de bootstrap é impresso na hora — sem segundo comando. O `AGENTS.md` gerado também instrui qualquer agente a executar esse playbook sozinho ao ver um intake pendente. |
| `--intake-text "<texto>"` | nenhum | O mesmo, inline, sem precisar escrever um arquivo antes. Mutuamente exclusivo com `--intake`; qualquer um dos dois escrito sem valor é erro de uso, nunca um projeto esqueletado sem o intake que você pediu. |
| `--date <YYYY-MM-DD>` | data do sistema | Sobrescreve a data nos artefatos. |
| `--force` | off | Re-esqueletiza um projeto que já existe. Reescreve apenas arquivos ainda **intocados**: quando o `AGENTS.md` ou o `.doctrina/product.md` carrega conteúdo que você escreveu, o `init` recusa e os nomeia (ADR 0016). |
| `--overwrite-content` | off | O segundo opt-in explícito que permite ao `--force` descartar `AGENTS.md` / `product.md` autorados. Sem ela, o `--force` sozinho não consegue destruí-los. |
| `--non-interactive` | off | Falha em vez de perguntar. |

O `init` precisa de uma descrição. Num terminal ele faz **uma** pergunta —
descreva o projeto: o que é, para quem, o que precisa fazer — e guarda a
resposta como intake, para o `next` não pedi-la de novo; depois diz o único
próximo passo: abrir o seu agente e pedir que ele leia o AGENTS.md e rode
`doctrina next`. Fora de um terminal ele **recusa** (saída `2`) em vez de
aceitar a string vazia que o EOF devolve — isso esqueletizava um projeto
com descrição em branco e sem aviso. Passe `--project-description` ou
`--intake`. Com descrição e sem intake, a linha final nomeia `doctrina
intake --text` (ou `doctrina work --from-diff` para um código existente) —
o mesmo passo que o `next` nomeia.

Num terminal interativo, o `init` também oferece a instalação de
adapter como passo de wizard quando `--agent` não foi passado
(responda `none` para pular); em pipes, CI ou sob `--non-interactive`
o prompt nunca dispara.

`init` recusa se `AGENTS.md` ou `.doctrina/` já existem, a menos
que `--force` seja passado.

**Para adicionar um agente a um projeto existente, use `doctrina adapter
add <nome>`** — não `init --force`. O `adapter add` é aditivo e nunca
toca em `AGENTS.md` ou `product.md`; o `init --force` re-esqueletiza e
agora recusa quando qualquer um dos dois carrega conteúdo autorado.

## `doctrina ui`

O console: o Doctrina com um rosto, para o humano no terminal. Rodar
`doctrina` sem argumentos num terminal também o abre; um pipe, um script
ou um agente continuam recebendo a ajuda.

```
doctrina                 # num terminal: o console
doctrina ui
doctrina ui --frame --cols 100 --rows 30
doctrina ui --json
doctrina ui --peers
doctrina ui --send api "add the coupon field to the order" --timeout 900
```

<!-- illustrative -->

```
 ◆ Doctrina  │  encurtador                                    ● claude   v0.22.0
 index ✓   coverage ✓ 100% (3/3)   trace · no anchors   verify ✓ 2 checks
────────────────────────────────────────────────────────────────────────────────
 › refuse an expired link with 410                 │ OPEN WORK
   └ Bash  doctrina work "refuse an expired link"  │ 0002-expired-links
   └ Edit  src/links.py                            │ ✓ plan ─ ● build ─ ○ close
 ◆ Opened 0002-expired-links, wrote the delta and  │ ■■■■■□□□□□  2/4 tasks
   the test; two tasks left.                       │
   ✓ 9 turns · 48.2s                               │ NEXT
                                                   │ 1 finish the open tasks
                                                   │   /work --resume 0002-expired-links
╭─ to claude · same conversation ──────────────────────────────────────────────╮
│ › _                                                                          │
╰──────────────────────────────────────────────────────────────────────────────╯
 enter send · / commands · @ mention · ↑↓ history · pgup/pgdn scroll · ? help
```

Os gates ficam no topo, a conversa é o corpo, o painel ao lado é a árvore
— o que está aberto e em que estágio, o próximo passo, o que fechou há
pouco — e você digita na linha de baixo. Com menos de 84 colunas o painel
vira uma faixa sob os gates. Na raiz de um workspace o painel lista os
projetos e as entregas abertas.

| Você digita | O que acontece |
|-------------|----------------|
| um pedido, com as suas palavras | Vai para o agente de IA que você já usa, e tudo o que o agente diz e faz aparece enquanto acontece: o texto, cada chamada de ferramenta, as chamadas que lhe foram recusadas, quanto tempo levou. O pedido seguinte continua a mesma conversa; `/new` começa outra. |
| `/comando` | Um comando do Doctrina, como você digitaria depois de `doctrina`: `/next`, `/status`, `/work "<pedido>"`, `/close <id>`. Uma lista filtra enquanto você digita — o ciclo da sessão primeiro — `tab` completa, e `enter` roda um comando que faz sentido sem argumento. A saída é a que o comando imprime em qualquer lugar. |
| `@artefato` | Uma spec, uma change aberta, uma skill ou uma decisão que o índice nomeia: `@spec:auth`, `@change:0001-login`, `@skill:cut-a-release`, `@adr:0005`. Num comando vira o id; num pedido o agente recebe o arquivo que ele nomeia (e, para uma skill, a instrução de segui-la). |
| `?` ou `/help` | O que o console entende. `/agent` escolhe o agente e `/model` o modelo dele, `/panel` esconde o painel, `/clear` limpa a conversa, `/quit` sai. |

Teclas: `enter` envia · `tab` completa · `↑ ↓` entradas anteriores (ou a
lista) · `pgup pgdn` rolam · `esc` interrompe o que está rodando, ou limpa
a linha · `ctrl+c` duas vezes para sair.

**O agente** (ADR 0032). A CLI não chama modelo nenhum. O pedido é
entregue à ferramenta de linha de comando do seu próprio agente, pelo modo
não interativo documentado dela — o mesmo binário, conta, regras e hooks
da sua IDE, numa sessão própria (ele não digita num painel de chat que já
está aberto). O console procura no `PATH`:

| Agente | Comando | Como é iniciado |
|--------|---------|-----------------|
| Claude Code | `claude` | `claude -p --output-format stream-json`, o prompt no stdin, `--resume <sessão>` no pedido seguinte. Edições são aceitas e o `doctrina` pode rodar; qualquer outro comando depende das configurações do próprio agente. Exercitado contra o binário real. É também a CLI que as extensões do Claude para VS Code e JetBrains rodam. |
| Cursor | `cursor-agent` (ou `agent`, onde o Cursor está em uso) | `-p --output-format stream-json`, `--resume <chat>`. Pela documentação do Cursor; não exercitado contra o binário. |
| GitHub Copilot (VS Code) | `copilot` | `copilot -p "<pedido>" -s --allow-tool='write, shell(doctrina:*)'`. O modo programático dele não documenta sessão a retomar, então cada pedido começa uma conversa. Pela documentação; não exercitado. |
| Codex | `codex` | `codex exec --json --sandbox workspace-write`, `codex exec resume <sessão>` no pedido seguinte. Pela documentação; não exercitado. |
| Gemini CLI | `gemini` | o prompt no stdin, `--approval-mode auto_edit`, saída em texto — cada pedido começa uma conversa. Pela documentação; não exercitado. |
| opencode | `opencode` | `opencode run "<pedido>"`. Pela documentação; não exercitado. |

O `/agent` lista todos, instalados ou não, com o binário que procurou;
`/agent <nome>` troca (uma lista completa o nome), e `/agent off` não
envia pedidos a lugar nenhum. O usado primeiro é o que você escolheu aqui
antes, depois o da IDE dona deste terminal, depois o que tem adapter no
projeto. `DOCTRINA_AGENT=<nome>` fixa um (`none` desliga) e
`DOCTRINA_AGENT_ARGS` acrescenta flags suas à linha de comando dele. O
Doctrina nunca passa uma flag que pule as aprovações de um agente: uma
chamada que o agente não pode fazer é recusada pelo agente e relatada na
conversa. Sem agente encontrado, um pedido não tem para onde ir e o
console diz por quê — nenhum escolhido, todos desligados por
`DOCTRINA_AGENT` com um instalado, ou nenhum no PATH; todo `/comando`
continua funcionando. O agente roda o próprio `doctrina` do console: um
lançador do CLI que abriu o console vai primeiro no PATH do agente
(`$DOCTRINA_HOME/console-bin/`), então `npx doctrina-cli ui` ou uma cópia
antiga no PATH nunca deixa o agente sem `doctrina`, ou com outra versão. O lançador (o `verify` grava o mesmo para as checagens dele) só é escrito
quando muda, de forma atômica, e um `DOCTRINA_HOME` dentro do projeto o põe
na pasta temporária do sistema (change 0383).

**Aprovar uma chamada.** Um agente iniciado pelo console roda no modo não
interativo, em que não pode perguntar: uma chamada que as configurações
dele não permitem é recusada. O console lista as chamadas recusadas
numeradas, como regras de permissão — `refused  1  Bash(npm test)` — e
`/allow 1` (ou `/allow all`) aprova: o agente fica sabendo o que foi
aprovado e continua na mesma conversa. `/allow Bash(npm run lint)`
acrescenta uma regra sua, `/allow` lista as regras e `/allow clear` as
esquece. Uma regra aprovada é um comando exato, guardado por diretório em
`$DOCTRINA_HOME/console.json` e passado como mais uma regra permitida
(`--allowedTools` do Claude Code, `--allow-tool` do Copilot); nada é
escrito no projeto, e nenhuma flag que pule as aprovações é passada. O
Cursor pergunta uma coisa antes de rodar numa pasta: se você confia nela.
No modo não interativo ele sai com "Pass --trust, --yolo, or -f"; o
console mostra `refused  1  trust this folder (--trust)`, e `/allow 1`
confia na pasta — guardado para este diretório, passado como `--trust` do
Cursor — e repete o pedido. `--yolo` e `-f`, que rodam todo comando sem
perguntar, nunca são passados; os comandos do Cursor são aprovados nas
configurações dele (`/allow trust` e `/allow --trust` dizem o mesmo). Um
agente que falha num certificado HTTPS que não consegue verificar — um
proxy da empresa assinando com a própria raiz — recebe o remédio: exporte
essa raiz como `.pem` e aponte `NODE_EXTRA_CA_CERTS` para ela antes de
abrir o console; nunca `NODE_TLS_REJECT_UNAUTHORIZED=0`.

**No Windows.** Agentes instalados pelo npm, e o agente do Cursor, são
lançadores `.cmd`. O console lê o lançador e inicia o que ele aponta — o
node e o script, ou um `.exe` — diretamente, então um pedido, um modelo ou
uma regra aprovada chega ao agente como foi digitado; só um lançador que
ele não consegue ler passa pelo cmd.exe, com cada argumento escapado. O
script sem extensão que o npm deixa ao lado de `claude.cmd` (feito para o
Git Bash) nunca é tomado pelo agente, esc encerra a árvore inteira de
processos do agente, e o `doctrina` do agente existe como `.cmd` e como
script para o Git Bash, onde o Claude Code roda seus comandos. Lá a roda do
mouse chega como uma rajada de setas: uma rajada rola, uma seta sozinha
continua sendo o histórico.

**Rolagem, flags, comandos como no terminal.** A roda do mouse rola a
conversa (pgup e pgdn também); shift — ⌥ no macOS — e arrastar selecionam
texto. Depois de um comando, uma palavra que começa com `-` lista as flags
dele como o próprio `--help` as nomeia; tab completa. Uma linha digitada
como no terminal — `doctrina status --json`, `--version`, `--help` — roda
como o comando em vez de ir para o agente; quando a palavra depois de
`doctrina` não é um comando nem uma flag ("doctrina me ajude com o
login"), a linha é um pedido.

**O modelo.** O `/model` mostra o que o agente em uso roda — o nome que
você escolheu, ou o padrão dele e o modelo que ele relatou — os nomes que
ele reconhecidamente aceita, e onde o agente lista os modelos da sua conta
(`agent models`, `codex debug models`). `/model <nome>` passa esse nome
na linha de comando do agente a partir do pedido seguinte (`--model
<nome>`; `--model=<nome>` no Copilot), `/model default` volta ao padrão, e
qualquer nome que o agente aceite pode ser digitado — o próprio agente
recusa o que não conhece. O modelo é guardado por agente. O opencode não
nomeia flag de modelo na página de que o Doctrina partiu: passe-a em
`DOCTRINA_AGENT_ARGS`.

**Um agente seu.** Qualquer outro agente de linha de comando — ou um
wrapper seu — é declarado uma vez em `$DOCTRINA_HOME/agents.json` (padrão
`~/.doctrina/agents.json`), como a linha de comando que você digitaria:

```json
{ "agents": [ {
    "id": "mine", "label": "My agent", "command": "mycli",
    "args": ["run", "--quiet", "{prompt}"],
    "model": ["--model", "{model}"],
    "resume": ["--session", "{session}"],
    "models": ["small", "large"]
} ] }
```

`{prompt}` é onde o pedido entra; sem `{prompt}` ele entra pelo stdin. A
saída é mostrada como texto, ou lida como eventos com `"output":
"stream-json"`. O `/agent` o lista ao lado dos outros e nomeia o que
estiver errado no arquivo.

O agente e o modelo que você escolheu ficam em
`$DOCTRINA_HOME/console.json`, por diretório em que o console foi aberto —
escolha sua, nunca um arquivo do projeto.

**Vários consoles** (ADR 0033). Consoles abertos para o mesmo trabalho — a
raiz de um workspace e os repositórios registrados nele, ou o mesmo
diretório — dividem uma sala. Cada um enxerga os outros: o cabeçalho os
conta (`↔ 2`), o painel os lista em CONSOLES, e o `/peers` diz o que cada
um está fazendo.

| Você digita | O que acontece |
|-------------|----------------|
| `/send <nome> <pedido>` | O pedido vai para aquele console. Ele mostra quem enviou, entrega ao próprio agente no próprio repositório, e a última mensagem desse agente volta para cá como relatório. `/send all …` pede a todo console que está ouvindo. Uma lista completa o nome. |
| `/peers` | Os consoles abertos na sala: nome, papel (a raiz do workspace é o planejador), agente e modelo, ocupado ou livre, ouvindo ou não. |
| `/listen off` · `/listen on` | Para, ou volta, a aceitar pedidos de outros consoles. Um console ouve por padrão; o que não ouve recusa o pedido e quem enviou fica sabendo por quê. |

Um pedido que chega enquanto algo roda espera a vez. Enquanto este console
trabalha, os comandos dele (`/peers`, `/send`, `/listen`, `/panel`,
`/clear`) continuam respondendo.

O agente de um console é avisado de quais consoles estão abertos, e pode
ele mesmo entregar uma tarefa a um deles:

```
doctrina ui --send <nome> "<a tarefa, autocontida>"
```

espera o relatório daquele console e o imprime — saída 0 quando o agente
dele terminou, 1 quando falhou, foi recusado ou não relatou dentro do
`--timeout` (600 segundos por padrão), 3 quando não há console aberto com
esse nome. Assim o agente do planejador, na raiz do workspace, entrega a
cada repositório o seu cartão, e você vê cada um trabalhar no próprio
terminal. Um pedido que foi entregue é feito onde chega: o agente que o
atende não é avisado dos outros consoles, e o `--send` se recusa a rodar
sob ele.

A sala é uma pasta em `$DOCTRINA_HOME` (`rooms/`), criada só para o seu
usuário: um arquivo por console dizendo que está vivo, e uma caixa de
entrada por console. Nenhuma porta é aberta e nada sai da máquina. Um
console que fecha sai da sala; um que morre some da lista em até dez
segundos.

O console não guarda nada sobre o projeto. O painel e os gates são lidos da árvore quando
ele abre e depois de cada comando e de cada resposta, por um processo
próprio, e cada `/comando` roda como a mesma CLI que você rodaria à mão.

| Flag | Função |
|------|--------|
| `--frame` | Imprime um quadro e sai, em vez de abrir o console — o que um pipe recebe de qualquer forma. |
| `--cols <n>`, `--rows <n>` | O tamanho do quadro, com `--frame` (padrão: o do terminal, ou 100×30). |
| `--json` | O estado do painel em JSON: `kind` (`project`, `workspace`, `none`), `gates`, `open`, `next`, `recent`, as `mentions` que o `@` completa, todo agente conhecido com o `file` em que foi achado (`null` se não instalado) e o `model` escolhido para ele, e os `peers` abertos na sala. |
| `--peers` | Lista os consoles abertos nesta sala — nome, papel, agente, ocupado ou livre, diretório — e sai. |
| `--send <nome>` | Entrega ao console `<nome>` o pedido passado como argumento e espera o relatório dele. |
| `--timeout <s>` | Quanto o `--send` espera (padrão 600). |

## `doctrina onboard`

Percorre o ciclo inteiro uma vez, neste repositório. O `next` nomeia uma
ação e supõe que o leitor sabe por quê; o `onboard` é para a primeira
sessão num projeto, ou para mostrá-lo a alguém novo: imprime os seis
passos, marca os que a árvore já mostra feitos e, para o primeiro que não
está, diz o que contar ao humano, onde parar e **perguntar** (ASK), e os
comandos a rodar.

```
doctrina onboard
doctrina onboard --json
```

<!-- illustrative -->
```
  ✓ 1. Install                        .doctrina/ and AGENTS.md are here
  ✓ 2. Describe the project           1 capability spec (codes)
  → 3. Pick a first task and open it
    4. Write the delta and the tasks
    5. Implement and prove
    6. Close

Step 3 — Pick a first task and open it
  Tell the human: A request that changes behaviour becomes a change before code is edited; …

  Candidates read from this repository:
    - codes #1                 no proof cited: Two URLs get two codes.
    - app.py:2                 TODO handle expired links before returning the code
  ASK the human to choose one of the candidates, or to name a small task of their own …
  Then run:
    doctrina work "<the task>"
```

Rode de novo depois de cada passo: ele não guarda nada e lê a árvore toda
vez, então um passo é marcado quando a árvore o mostra — existe uma spec,
há uma change aberta, as tarefas dela estão escritas, estão marcadas, há
uma change arquivada. As candidatas a primeira tarefa são um critério de
aceite que não cita prova (ou cuja prova sumiu) e, depois, um
`TODO`/`FIXME` deixado num arquivo de código rastreado; são sugestões, e
quem escolhe é o humano. Num projeto que já fechou uma change, todos os
passos estão marcados e ele imprime o tour para quem chega: os comandos
para ler o projeto e a última change fechada como exemplo completo.

Funciona antes do `doctrina init` — o primeiro passo é a instalação — e
não escreve nada. Os adapters `claude` e `cursor` o instalam como
`/doctrina-onboard`.

| Flag | Função |
|------|--------|
| `--json` | Os passos com seu estado, o passo atual (`null` quando todos estão feitos) e as candidatas a primeira tarefa. |

## `doctrina intake [<file>]`

Armazena a descrição completa do projeto literalmente em
`.doctrina/intake.md` e imprime o **playbook de bootstrap** — a
sequência ordenada de instruções que o agente de IA hospedeiro executa
para converter essa intenção no conteúdo de `product.md` e nas specs de
capabilities. O próprio CLI não faz nenhuma interpretação de linguagem
natural; a inteligência mora no agente executor (ver ADR 0005). O
playbook prende o agente ao intake: todo requisito vem de uma frase dele,
valores exatamente como escritos, uma contradição ou um valor ausente vira
pergunta, e antes dos gates uma releitura confere que nada caiu nem entrou.

```
doctrina intake descricao.md
doctrina intake --text "Uma loja com login, catálogo e checkout"
doctrina intake                       # reimprime o playbook de um intake pendente (absorb ou bootstrap)
doctrina intake --converted           # encerra o bootstrap
```

| Flag | Função |
|------|--------|
| `--from-code` | Para um repositório que já tem código: guarda o **inventário do código** como intake, lido do repositório inteiro: cada **unidade** (um diretório com manifesto próprio — cada serviço de um repositório poliglota, cada pacote de um monorepo) com seu build, nome, gerenciador de pacotes, frameworks e testes; o ferramental de workspace; as linguagens por extensão; as áreas candidatas dentro de cada unidade (os pacotes de funcionalidade de uma árvore JVM inclusive); os pontos de entrada; as interfaces (OpenAPI, protobuf, GraphQL, AsyncAPI, pastas de rotas); migrations e schemas; os manifestos de CI e de runtime; os **nomes** das variáveis dos `.env` de exemplo (nunca os valores; um `.env` real é citado como presente e nunca lido); a documentação, as decisões e as instruções de agente que já existem; e **o que ele não conseguiu ver**. Cada fato nomeia o arquivo de onde veio. Os comandos de build e teste se dividem entre os que o `verify --init` semeia e os que não — longos, interativos, o placeholder do npm, ou arquivos de teste sem runner declarado. Ele imprime o **playbook de absorção**: o que o código faz hoje e nada mais, nenhum requisito sem o código que o faz, valores como o código os escreve, uma checagem dos fatos por um leitor que não escreveu a spec, e toda pergunta que o código não responde enviada ao humano. Recusa um intake convertido (saída `3`) e um pendente sem `--force`. |
| `--text "<descrição>"` | Descrição inline em vez de um arquivo. |
| `--converted` | Marca o intake armazenado como convertido, encerrando o bootstrap. Nada mais escreve esse cabeçalho, e o `validate` recusa qualquer valor além de `pending` ou `converted`. Recusa com saída `1` enquanto o `validate` reporta erro, listando-os — converter é afirmar que o bootstrap terminou; `--force` converte mesmo assim. Sai `3` quando não há intake para marcar. |
| `--force` | Com `--converted`, converte mesmo com o `validate` falhando. Fora isso, sobrescreve um `.doctrina/intake.md` existente que ainda esteja `pending`. Um intake **convertido** nunca é reaberto — `--force` recusa com saída `3` e aponta `doctrina intent add` (intenção nova) e `doctrina work` (mudança de comportamento). |

O positional aceita os dois. Um valor que não pode ser um caminho — uma
frase, com espaços e sem separador nem extensão de documento — é lido como a
descrição em si, e o CLI diz isso uma vez no stderr; o `--text` é a forma
explícita. Qualquer coisa que possa ser um caminho é tratada como caminho,
então um arquivo real nunca é confundido com prosa, e um caminho inexistente
continua sendo erro. O `doctrina init --intake` segue a mesma regra, com o
`--intake-text` como forma explícita dele.

Os passos do playbook: ler o intake, preencher cada seção de
`product.md`, derivar a lista de capabilities e rodar `spec new` +
escrever EARS por capability, registrar quaisquer ADRs forçados, rodar
`clarify --all` e `validate`, e então encerrar o bootstrap com
`doctrina intake --converted`. O `next` decide por esse cabeçalho, então
quem o escreve é o CLI e não a mão. Ele recusa (saída `1`) enquanto o
`validate` reportar um erro ou enquanto o `product.md` ainda for o
template — Vision, Problem e Target users todos sem texto, sob os
cabeçalhos em inglês ou em português (`## Visão`, `## Problema`,
`## Usuários-alvo`), que a recusa nomeia; `--force` converte mesmo assim. Após a conversão as specs são a única
fonte de verdade — o intake nunca é editado para mudar requisitos. Sai
com `3` quando nenhuma fonte é dada e nenhum intake existe.

## `doctrina triage ["<prompt>"]`

Classifica um pedido **antes** de esqueletizar qualquer coisa, e
diagnostica o sistema em execução.

O `work` era a resposta para todo pedido, então um workflow quebrado, um
valor de env vazio e uma suíte que não rodou nada viravam changes com
proposal, tasks e delta de spec — meia hora de cerimônia para um bug que
o YAML já explicava, e um close que atestava um diagnóstico. Três raias,
porque três tipos de pedido falham de formas diferentes:

| Raia | O que significa | Para onde vai |
|------|-----------------|---------------|
| `PRODUCT` | muda comportamento; o delta de spec é o ponto | `doctrina work` |
| `RUNTIME` | ligado errado, vazio, ou não rodou nada; não há delta a escrever | diagnostique antes |
| `CHORE` | só implementação, já especificado | `doctrina work --chore` |

```
doctrina triage "o job de CI está verde mas 0 cenários rodaram"
doctrina triage            # sem prompt: só roda os checks de runtime
doctrina triage --env      # também checa o .env local
```

O classificador é casamento determinístico de termos e imprime os sinais
que casou — uma dica, como o palpite de capability do `work` (ADR 0005).
Nunca recusa. O `work` o consulta e **segura** um prompt confiantemente
de runtime com saída 3 (uma precondição, não um prompt ruim); `--force`
abre o change mesmo assim.

### Trilhas: quanta cerimônia um pedido merece

A raia diz que tipo de pedido é; a **trilha** diz quanta cerimônia ele
merece. A medida não é o tamanho do diff — é se uma frase de uma spec fica
falsa, ou se falta uma. Mudar em uma linha um timeout que a spec declara é
uma change; reformatar duzentas linhas não é.

| Trilha | O que muda | O caminho |
|--------|------------|-----------|
| `direct` | nada que uma spec diz — um typo, um comentário, formatação, uma correção que faz o código cumprir o que a spec já diz | editar · `doctrina verify` · commit |
| `chore` | o build, o ferramental ou a doc, com registro — nenhuma spec muda | `doctrina work --chore "<pedido>"` |
| `change` | comportamento — uma frase de uma spec fica falsa, ou falta uma | `doctrina work "<pedido>"` |

O `triage` imprime `DIRECT` no lugar da raia para um prompt cujas palavras
só podem significar uma edição direta — um typo, um erro de ortografia,
espaço em branco, um comentário obsoleto, código morto, um import não
usado, em inglês ou português — e o `--json` traz `track` (`direct`,
`chore`, `change`, ou `diagnosis` para um problema de runtime). Um prompt
que também carrega um sinal de produto ou de runtime nunca é direto. Uma
correção que restaura o que a spec já diz também é direta, e nenhuma lista
de palavras sabe disso: é decisão do agente, pela regra que o `AGENTS.md`,
a regra do Cursor e o hook de prompt enunciam.

Com ou sem prompt, o `triage` também roda os checks de runtime sobre todo
contrato — os mesmos checks e o mesmo veredito do `contract check`: a
fiação declarada contra o workflow, defaults de consumidor com semântica
vazio-vs-ausente, enums declarados e seletores que não casariam nada.

| Flag | Função |
|------|--------|
| `--env` | Também checa o `.env` local contra os enums declarados. Reporta **apenas nomes e pertinência** — um valor rejeitado nunca é impresso, então a saída é segura de colar. |
| `--json` | Emite `{ lane, confident, contracts, declared, findings, errors }`. |

Sai 0 quando não há erro de runtime (warnings permitidos), 1 quando algum
erro permanece.

O classificador lê português tanto quanto inglês: o prompt é dobrado
(acentos removidos, minúsculas) e cada lista de sinais carrega os dois
vocabulários, então "o build está quebrado no CI, a variável nunca chega
ao processo" é segurado como RUNTIME exatamente como o gêmeo em inglês.
O `clarify` faz o mesmo quando a língua é detectada por arquivo: um
documento bilíngue é varrido com os dois léxicos.

## `doctrina work "<prompt>"`

Transforma um prompt curto em um change totalmente esqueletizado mais o
**playbook de trabalho** que o agente hospedeiro executa. O CLI deriva
um id de change sequencial (`NNNN-<slug>`), abre a pasta do change pelo
mesmo caminho de `change new`, registra o prompt literalmente sob o
`## Why` da proposal, ranqueia as specs existentes por sobreposição
determinística de termos como dica de capability, e imprime os passos
ordenados: context, spec delta, tasks, implementar, depois `doctrina
change check <id>` para prever o close e `doctrina close <id>` para
terminar. Nenhuma
interpretação de linguagem natural acontece no CLI (ver ADR 0005).

```
doctrina work "adicione login com email e senha"
doctrina work "endurecer regras de senha" --capability auth
doctrina work "refazer billing" --id 0042-billing-overhaul
```

O `--quiet` avisa quando o plano ainda é o do esqueleto e nomeia o `change
fill` que o escreve (change 0406). Um `tasks.md` sem nenhuma tarefa reprova
o `change check` — não é lido como terminado.

Uma credencial no pedido ou no `--title` nunca chega à change (change 0401):
a proposal, o índice e o playbook a registram como `<redacted: <id>>`, o id
a deixa de fora, e uma linha `secret:` diz para manter o valor fora de todo
arquivo e rotacioná-lo.

O slug é truncado em fronteira de palavra (nunca no meio de um token), e
o playbook fecha com `doctrina close <id>` (o fechamento atestado em uma
passada) depois de um checkpoint explícito de ADR — "esta change decide
algo estrutural? registre antes de fechar."

Os passos abrem com um resumo de cinco linhas, **In short** — ler o
contexto, escrever o delta com `change delta`, trocar as tasks
placeholder e o What da proposal, implementar, `close` — para o agente que
precisa da forma antes do detalhe. O passo 3 oferece `doctrina change
delta` (ele escreve as linhas de op e as testa em seco) antes do formato
de delta escrito à mão, e o passo 4 diz que nenhuma task aplica o delta:
o close aplica, e um `change apply` antes também serve.

O `doctrina context <cap> --for …` do passo 1 leva o pedido entre aspas
para o shell — aspas simples quando ele tem `$`, crase ou aspas — então
`R$ 2,00` continua `R$ 2,00` e nada nele roda ao ser colado (change 0389; a
change 0235 removia esses caracteres).

O change também ganha um **delta esqueletizado** em
`specs/<cap>/delta.md` com o header `**Operation:**` pré-preenchido
(`MODIFIED` quando a spec existe, `ADDED` quando não) — o delta era
historicamente o único arquivo 100% escrito à mão do fluxo, e um header
ausente só explodia dias depois no `analyze` do fechamento. Ele é escrito
sempre que a CLI consegue nomear a capability: por `--capability`, ou
pelo ranking quando o primeiro colocado supera o segundo por uma margem
real (um termo casado inteiro, que o desempate por tamanho sozinho nunca
produz). Um delta vindo do ranking é sempre `MODIFIED` — o ranqueador só
enxerga specs que existem — e carrega um comentário dizendo que é
palpite, com o score que venceu e o comando que corrige. Abaixo da
margem nada é escrito: um cara-ou-coroa colocado numa pasta é pior que
arquivo nenhum. O ranking do prompt esqueletiza; `--from-diff` e
`--chore` não.

E só quando o pedido **nomeia** a capability, ou divide com a spec ao menos
metade das suas palavras (change 0377): na comparação de dogfood, dez de
doze pedidos de capability nova — uma função de pagamento, um parser de
preço — caíram na spec do carrinho, com a qual dividiam poucas palavras.
Quando nenhuma capability ranqueada é nomeada, nenhum delta é escrito e o
ranking diz isso, nomeando `doctrina spec new <nome>` para uma capability nova.

| Flag | Função |
|------|--------|
| `--title "<curto>"` | Título curto de exibição: dirige o slug do id e o H1 da proposal; o prompt completo continua indo para o `## Why`. Sem ela, o id vira as primeiras palavras de conteúdo do prompt e o H1 mantém o prompt inteiro — curto para digitar, inteiro para ler. Um caminho no prompt conta como o nome do arquivo, sem as palavras de diretório e extensão (change 0391). |
| `--capability <cap>` | Fixa a capability em vez de ranquear matches. O delta é pré-preenchido de todo modo; o pin apenas dispensa o comentário de palpite. |
| `--quiet` | Registra o change e imprime uma linha — sem playbook. Para registrar backlog ("anotar 19 works agora, começar nenhum"); reimprima depois com `--resume <id>`. |
| `--id <id>` | Sobrescreve o id de change derivado. |
| `--chore`, `--no-spec` | Abre um change de chore sem spec (infra/docs/build), com playbook que pula as etapas de delta. |
| `--consolidate <cap>` | Abre uma change que consolida a spec de `<cap>`, com playbook próprio (abaixo). Não precisa de prompt. |
| `--delivery <id>` | Esta change é a parte do repositório numa entrega do workspace (`doctrina delivery`): a proposal ganha `- **Delivery:** <id>`. Recusado antes de criar qualquer coisa quando a entrega não existe (saída `2`) ou não foi roteada para este repositório (saída `3`, citando `delivery route`). O playbook que imprime é o curto — os passos numa linha cada e `work --resume <id>` para o inteiro — já que o playbook da entrega deu a orquestração. |
| `--design` | Também esboça o `design.md`, para um change com escolhas não triviais (opt-in, como em `change new --design`). |
| `--force` | Sobrescreve uma pasta de change existente, e passa pela retenção de raia descrita abaixo. |

**`--consolidate <cap>`: uma spec pode encolher.** Toda change acrescenta,
então uma spec só crescia — nada tirava um requisito. O `work
--consolidate auth` abre uma change comum fixada em `auth` (delta MODIFIED
esqueletizado) e imprime a forma medida da spec — linhas, requisitos por
subseção EARS, critérios — e um playbook: ler a spec e sua história, achar
o que ela diz duas vezes ou o que uma regra posterior substituiu, e
escrever o delta com o `change delta` e as ops de remoção
(`remove-requirement`, `remove-criterion`, `replace-requirement` para fundir
dois em um). Decidir o que é redundante é do agente (ADR 0005); o CLI mede e
aplica. Nenhum comportamento muda, e o gate de coverage do close continua
exigindo prova de cada critério mantido. O aviso de 400 linhas do
`validate` cita este comando.

**Um pedido que repete trabalho existente é segurado.** Antes de
esqueletizar, o `work` compara o prompt com as changes abertas e com as
arquivadas nos últimos 14 dias (sobreposição determinística de termos,
medida dos dois lados; o nome de uma capability conta como um termo só,
como quer que esteja escrito, então citar a capability não repete nada). Uma que ele repete em boa parte segura o pedido com
saída 3, nomeando-a: uma change aberta é retomada (`work --resume <id>`), uma
arquivada é relatada como feita, com o caminho. Uma review de campo achou um
pedido de "criar o doctrina work" para duas changes já fechadas. `--force`
abre a change mesmo assim.

Antes de esqueletizar qualquer coisa, o `work` consulta o classificador de
raia (veja [`doctrina triage`](#doctrina-triage-prompt)). Um prompt que
confiantemente lê como problema de **runtime** — um workflow, um valor de
env, uma execução que não rodou nada — é **segurado** com saída 3 (uma
precondição: o trabalho pode estar certo, só não foi diagnosticado) e
apontado para o `triage`, para que nenhuma cerimônia seja gasta com um bug
que o YAML já explica. O classificador é casamento determinístico de
termos e pode errar: `--force` abre o change mesmo assim, e `--chore` é a
raia para fiação que a spec já cobre.

Um prompt que lê como edição **direta** — que não muda nada que uma spec
diz (veja [Trilhas](#trilhas-quanta-cerimônia-um-pedido-merece)) — não
abre nada: o `work` imprime as três trilhas e sai 0, porque não há change
de que fazer registro. `--force` abre a change mesmo assim, `--chore` a
registra, e nomear `--capability`, `--delivery` ou `--id` pula a leitura:
o autor já escolheu.

## `doctrina spec new <capability>`

Cria uma nova spec de capability a partir do template.

```
doctrina spec new billing
doctrina spec new checkout-flow --bug
doctrina spec new payments --purpose "Recebe pagamentos e os estorna." \
  --requirement "event: Quando um estorno é pedido, o sistema deve anular o pagamento." \
  --criterion "[unverified] um estorno anula o pagamento" --realizes "SC2"
```

Escreve `.doctrina/specs/<capability>/spec.md` e adiciona entrada
em `.doctrina/index.json`. `--purpose`, `--requirement "<seção>: <texto>"`
e `--criterion` (ambos repetíveis), `--realizes`, `--source`, `--status` e
`--implementation` escrevem o conteúdo pelas mesmas ops de um delta, antes
de o arquivo existir: um requisito cuja seção não é uma das cinco formas
recusa sem escrever nada, e um que a checagem EARS aponta é nomeado no
idioma da spec quando ela é criada. Uma seção de requisitos que as flags
deixam vazia fica sem bullet. `spec set --source` escreve o cabeçalho
Source de uma spec existente. O `spec set --risk high|normal` escreve o cabeçalho Risk — com `high`,
toda change que toca a capability espera o `change approve` de uma pessoa
(veja abaixo). Nomes de capability — e de contrato e de
skill, que partilham a gramática — são minúsculas, dígitos e hífens,
começam por letra, não têm hífen final nem duplo, têm no máximo 64
caracteres e nunca são um nome de dispositivo reservado do Windows (`con`,
`prn`, `aux`, `nul`, `com1`–`com9`, `lpt1`–`lpt9` — uma pasta que o git
não enxerga nem remove lá). O erro nomeia a regra que falhou.

Uma spec de capability tem dois eixos independentes: o `Status:` do
documento (`draft` → `active` → `deprecated`) e o estado de
`Implementation:` (`planned` → `partial` → `implemented` → `verified`).
Um esqueleto novo nasce um honesto `draft`/`planned`; promova o `Status`
para active quando refletir a intenção, e avance o `Implementation`
conforme o código entra. O `validate` avisa quando uma spec `active`
continua `planned` sem nada construído por trás — uma afirmação de
inventário sem lastro.

Um critério de aceitação ainda no formato placeholder do esqueleto — o
`<observable signal>` citando `path/to/test` que o `spec new` escreve — é
reportado pelo `validate`, porque a prova dele não resolve em lugar nenhum e
apareceria depois como falha de cobertura no close da próxima change que
tocar a capability.

O esqueleto também traz um header `**Realizes:**` (ADR 0011): nomeie os
anchors de critério de sucesso do `product.md` (`[SC1]`) que esta
capability entrega, ou registre `n/a — <porquê>` para uma capability
interna. A proveniência é opt-out — o `validate` avisa quando uma spec
`active` no eixo de implementação não declara header `Realizes:`, e o
`doctrina trace` reporta o elo intenção→capability. Um header que ainda
carrega o placeholder do próprio esqueleto conta como header ausente: o
escape é deliberado, e precisa ser acionado deliberadamente.

| Flag | Função |
|------|--------|
| `--bug` | Esqueletiza o template no formato de bug (current/expected/unchanged behaviour) em vez da spec EARS de capability. |
| `--force` | Sobrescreve uma spec existente. |

## `doctrina spec list`

Uma linha por spec de capability: id, versão, status do documento,
estado de implementação, contagem de linhas e data de última
atualização, lidos dos headers da spec.

```
doctrina spec list
```

Read-only. Par do `skill list` e do `decision list`.

## `doctrina spec set <capability>`

Edita os headers de uma spec — e opcionalmente a marca de um
critério de aceitação — e ressincroniza o index no mesmo passo,
para que a spec e o `index.json` nunca divirjam (ADR 0007/0009).
Todas as operações pedidas aplicam atomicamente: qualquer erro
deixa a spec intocada.

```
doctrina spec set billing --implementation partial
doctrina spec set billing --bump minor --criterion "2:verified"
doctrina spec set billing --criterion "1:verified:test/a.test.js" --criterion "2:verified:test/b.test.js" --implementation auto
```

| Flag | Propósito |
|------|-----------|
| `--implementation "<estado>"` | Define o header `Implementation:` (`planned` → `partial` → `implemented` → `verified`). |
| `--implementation auto` | Define o estado que a **aritmética do coverage** sustenta: `verified` quando todo critério cita prova que resolve, `partial` quando alguns citam, `planned` quando nenhum cita. Recusa uma spec sem critérios de aceite em vez de chutar, deixando-a intacta. É a mesma derivação de que o `validate` avisa e que o `close` propõe como op `set-header` — veja [Gating](gating.md). |
| `--status "<estado>"` | Define o header `Status:` do documento (`draft` / `active` / `deprecated`). |
| `--realizes "<âncoras>"` | Define o header `Realizes:` — as âncoras do product.md que a spec entrega (`SC1, SC2`), ou `n/a — <por quê>` quando não há nenhuma a rastrear. |
| `--bump major\|minor\|patch` | Incrementa o `Version:` da spec. |
| `--version X.Y.Z` | Define o `Version:` da spec explicitamente. |
| `--criterion "<n>:<marca>[:<caminho,...>]"` | Define a `[marca]` do critério *n*, ex.: `"2:verified"`. `[verified]` exige uma prova citada: num critério que não cita nenhuma ele é recusado (saída `2`) — nomeie o teste depois de um segundo dois-pontos, `"2:verified:test/x.test.js"`, e ele acrescenta `— verified by \`test/x.test.js\`` (um caminho que o critério já cita sem crases ganha as crases onde está — um "verified by test/x.test.js" sem crases não é citação que o coverage lê). Repita-o para vários critérios; eles se aplicam antes do `--implementation auto`, que deriva dos critérios como a chamada os deixa. Um critério que muda sem `--implementation` nomeia um header `Implementation:` que o coverage já não sustenta. |

Carimba `Last updated:` e regenera `.doctrina/index.json` a partir
da árvore, ecoando a versão resultante da **spec** (não a do CLI — as
duas eram idênticas na saída, e a ambiguidade foi um papercut da review
de campo). Sem nenhuma flag de edição, sai com código 2.

Os dois cabeçalhos e a marca do critério têm um **domínio**, imposto em
toda porta: `Status` é `draft | active | deprecated`, `Implementation` é
a escada de quatro degraus acima, e a marca de um critério é
`[verified]`, `[unverified]`, `[orchestration]`, `[property]`, `[inspected]` ou `[manual]`. O `spec set`, o bloco
`ops` de um delta e o `validate` leem a mesma lista, então `--status
bogus` é recusado com a spec intocada, e um valor digitado à mão fora da
lista é um erro do `validate`, não um estado que o `prime` reporta.
`[verified]` (e `[property]`) afirma um teste: o `coverage` o conta como
provado só por um arquivo de teste, um arquivo que uma verificação do
verify executa, ou uma verificação que ele nomeia (`verify:<check>`); um
provado por qualquer outro arquivo é apontado como *verified by no test*,
e o `coverage --strict` falha. Um arquivo de teste é reconhecido pelo
caminho: uma pasta `test`, `tests`, `__tests__`, `spec` ou `e2e`, um nome como
`x.test.js`, `x_test.go` ou `test_x.py`, ou um nome .NET terminado em `Test`
ou `Tests` (`BodyTests.cs`, também `.fs` e `.vb`). Quando ler o arquivo É a prova — um
manifesto de pacote, um modelo, uma página de docs — marque o critério
`[inspected]`: ele é coberto, e contado à parte. Uma
nota depois da palavra continua válida (`planned — adiado, ver ADR
0007`): só a palavra é verificada. Um texto provisório no lugar da prova —
"verified by `a definir`", `TBD`, `TODO`, `pendente`, `—` — não prova
nada: o `coverage` e o `validate` o apontam e dizem para marcar o critério
`[unverified]`, sem "verified by", até um teste ou verificação provar.
Quando a prova é uma rodada de QA feita por uma pessoa, marque o critério
`[manual]` e cite uma checagem manual do `verify.json` (`verify:qa`,
declarada `{"name": "qa", "type": "manual", "rubric": "…"}`): ele conta
como coberto depois que `doctrina verify --signoff "qa=<nota>"` registra a
rodada, e até lá o `coverage` o aponta como aguardando sign-off.

## `doctrina change new <id> "<title>"`

Abre uma proposta de change.

```
doctrina change new 0042-add-saml "Adicionar login SAML"
```

O id nomeia um diretório, então obedece a uma gramática: letras
minúsculas, dígitos e hífens, começando por letra ou dígito — a forma que
o `doctrina work` deriva. Qualquer outra coisa é erro de uso (exit 2) e
nada é escrito. Sem essa regra, `change new ../../../outro/evil`
esqueletizava uma change **fora do projeto**, e um id como
`0003-com espaco` era aceito aqui e depois carregado por `validate`,
`index rebuild` e `next` como legítimo — produzindo uma linha de
remediação que não dava para executar.


Escreve `.doctrina/changes/<id>/` com `proposal.md` e `tasks.md`; o
`design.md` só é esqueletizado sob `--design` — na prática ele ficava em
branco em toda change que não pediu um — e o diretório
`specs/<capability>/` aparece quando há um delta para pôr dentro, nunca
antes: um vazio afirma que deltas moram ali quando ninguém escreveu
nenhum. Adiciona entrada em `.doctrina/index.json`
sob `changes`, **derivada da proposta em disco** pelo mesmo construtor que
o `index rebuild` usa — um campo que o derivador conhece e uma entrada
montada à mão não tem é drift de índice no instante em que a change abre, e
foi exatamente o que o campo `lane` fez. Pela mesma razão o `work` registra
a change só depois de terminar de escrever a proposta (lane e specs
afetadas carimbados), então a árvore que ele deixa passa no `doctrina
validate` sem rebuild.

O `<id>` é o nome do diretório. Convenção: `NNNN-slug`.

| Flag | Função |
|------|--------|
| `--chore`, `--no-spec` | Abre uma change chore sem spec (infra/docs/build) que ainda ganha proposal + ledger. |
| `--design` | Também esqueletiza `design.md` (opt-in). |
| `--force` | Sobrescreve uma pasta de change existente. |

## `doctrina change apply <id...>`

Aplica cada delta encontrado em
`.doctrina/changes/<id>/specs/`. Vários ids rodam em sequência, cada um
independente (fechamento em lote de backlog); o código de saída é o pior
resultado por id. Um id é o nome da pasta da change: um caminho, `.`, `..`
ou `archive` é recusado com saída 2 antes de qualquer leitura — o mesmo
vale para `archive`, `check`, `tick`, `abandon`, `close` e `work --resume`.

**Gateado por `structure`** (ADR 0017): o `apply` recusa quando a
checagem estrutural (a primeira seção do `change check`) reprovaria, e não
escreve nada. As precondições pertencem à
transição, não ao comando que a dirige, então o `apply` exige exatamente o
que o caminho do `close` exige — um agente não consegue alcançar por um
caminho um estado que outro caminho proíbe. O `--force` dispensa a
*checagem* e registra o gap no ledger; não dispensa a operação, então um
apply forçado por cima de um delta malformado ainda falha ao tentar lê-lo.
Também é gateado pela **aprovação** de um plano `Risk: high`, que o `--force`
não dispensa (ADR 0046, em `doctrina close`).

```
doctrina change apply 0042-add-saml
doctrina change apply 0042-add-saml 0043-rate-limit 0044-audit-log
```

Semântica:

- **ADDED:** escreve o corpo completo do delta na spec alvo. Um alvo que
  ainda é o **esqueleto intocado do `spec new` é substituído** — esse é o
  fluxo canônico de capability nova (`spec new` → escrever o delta ADDED
  → apply). Só um alvo com conteúdo real recusa (use MODIFIED, ou
  remova-o antes).
- **REMOVED:** deleta a spec alvo.
- **MODIFIED com bloco ` ```ops `:** aplicado mecanicamente — todas as
  ops ou nenhuma (ADR 0007). Os verbos cobrem headers (`set-header` /
  `bump-version`), critérios de aceitação (`set-criterion` /
  `replace-criterion` / `append-criterion`) e os bullets EARS de
  requisito (`append-requirement <seção>: <texto>` /
  `replace-requirement <seção> <n>: <texto>`, seções
  `ubiquitous|event|state|unwanted|optional`), então um delta típico
  aplica de ponta a ponta sem merge manual. Dois verbos tiram algo —
  `remove-requirement <seção> <n>` e `remove-criterion <n>` (os
  critérios depois dele são renumerados), cada um aceitando um
  `: <por quê>` opcional — para que uma spec possa encolher além de
  crescer (veja `work --consolidate`). Um replace ou uma remoção leva o
  item inteiro, linhas de continuação incluídas. Ops `append-*` resolvem
  numeração/posição na hora do apply, então changes abertas
  concorrentes anexando à mesma spec nunca colidem. A sintaxe vive no
  template do delta e no playbook do work.
- **MODIFIED sem bloco:** imprime `manual[MODIFIED]` com um ponteiro;
  você faz o merge à mão. As seções de prosa também têm ops
  (`append-section` / `replace-section <Título>: <texto>`), então um bloco
  cobre Purpose e Out of scope.

Quando todos os deltas processam com sucesso (sem erros e sem merges
manuais) e pelo menos um delta foi escrito, o `Status:` do proposal
flipa de `proposed` para `applied` e uma linha `Applied:` é adicionada.
Uma change cujos merges ficaram manuais ganha o carimbo na hora do
`change archive`, então o arquivo nunca contradiz o ledger.

**Aplicar de novo.** As ops são aditivas, então uma change aplicada não é
aplicada duas vezes: o `apply` responde "already applied — nothing to do".
O que ele aplicou fica registrado — a última linha do `proposal.md`, um
comentário que nomeia cada delta e cada uma das ops dele — porque uma change
não está terminada quando é carimbada: um `close` que aplicou e depois parou
num gate seguinte costuma ser consertado com mais uma op (`doctrina change
delta`) ou mais um delta. Esses são aplicados na próxima execução, e só
esses; o `close` diz quais. Uma op que já foi aplicada e depois foi editada
ou removida para o apply (saída `1`): a spec guarda o que ela escreveu,
então a correção entra como uma op nova. Uma change aplicada por uma CLI
mais velha não tem registro e fica como está, como antes; `--force` aplica
tudo de novo.

## `doctrina change archive <id...>`

Move um change aplicado para
`.doctrina/changes/archive/YYYY-MM-DD-<id>/` e atualiza o index.
Vários ids rodam em sequência; o código de saída é o pior por id.

```
doctrina change archive 0042-add-saml
doctrina change archive 0042-add-saml 0043-rate-limit
```

Arquivar é o ato de declarar um change terminado, então ele é **gateado
por `verification`** (ADR 0017): o CLI **recusa** (exit 1) enquanto
qualquer caixa no `tasks.md` ou na seção `## Verification` do proposal
estiver desmarcada (uma lista antiga de `## Closing steps` — aplicar,
arquivar, atualizar o índice — não conta: é o que o close faz). Ele
deliberadamente não
re-roda o gate `structure` — aquele gate pergunta "isto é seguro de
aplicar?", e depois de um apply bem-sucedido a checagem de alvo ADDED
reportaria a prova do sucesso como conflito. Termine e marque os itens, ou passe
`--force` para arquivar mesmo assim — o que imprime os itens pendentes
e registra o gap. É a diferença entre "caixas marcadas" e "verificação
passou".

| Flag | Função |
|------|--------|
| `--force` | Arquiva mesmo com a verificação incompleta (registra o gap). Não dispensa a decisão de uma pessoa — veja *O que o `--force` não dispensa*, em `doctrina close`. |
| `--reason "<por quê>"` | Com `--force`, num terminal interativo: passa por uma decisão de pessoa e registra a exceção. |

Arquivar também anexa um resumo de uma linha (data, id, título,
specs afetadas) em `.doctrina/changes/archive/LEDGER.md` — o jeito
barato de escanear a história sem abrir as pastas do archive, que
ficam fora do caminho de leitura default. O CLI só anexa; edite o
ledger à vontade.

## `doctrina change check <id...>`

Dry-run pré-fechamento — tudo que o `close` recusaria, listado **antes**
de qualquer coisa rodar, com a remediação ao lado de cada achado.
Read-only; o `doctor` por-change.

```
doctrina change check 0042-add-saml
```

Três passes mais um advisory:

1. **estrutura** — os mesmos checks que o `analyze` roda (proposal,
   tasks, headers de delta, alvos), incluindo a falha de change oco:
   `tasks.md` ainda com os `- [ ]` vazios do esqueleto significa que o
   change foi aberto mas nunca planejado.
2. **dry-run das ops** — o bloco ` ```ops ` de cada delta MODIFIED
   executado em memória contra a spec alvo: uma op que falharia na hora
   do apply (header ausente, critério ou requisito inexistente, verbo
   desconhecido) é reportada aqui, não no fechamento. Um delta sem bloco
   ops é sinalizado como merge manual, para o fechamento ser planejado
   em volta dele. A spec que as ops produzem também passa pelos
   léxicos do clarify: uma palavra vaga que o delta escreve vira aviso
   agora, e não um `clarify` vermelho depois do merge.
3. **gate do archive** — as caixas desmarcadas que o `archive` vai
   recusar, com o conserto em lote (`change tick <id> --all`) nomeado —
   e, numa change ainda não aplicada, o que o `close` pergunta antes do
   apply, pela mesma função: o coverage das specs como os deltas as
   deixam (um critério cuja prova não é um caminho entre crases), o gate
   de docs, o gate de changelog e se o `Affects specs:` do proposal bate
   com os deltas (uma capability nomeada sem delta, ou um delta para uma
   não nomeada). Cada recusa é uma linha `✗ [close]`, então o `ready to
   close` nunca encontra um close que recusa. Cada pergunta em aberto que
   o proposal ainda lista é uma linha `?` — nunca uma recusa: quem pediu a
   change decide, e o close a repete na frase para o humano.

Advisory (nunca bloqueia): os ADRs aceitos cujo texto cita as
capabilities tocadas — se a change altera o que um ADR decidiu, registre
o amendment (`decision supersede` / `decision new`) em vez de passar por
cima em silêncio.

Com `--verbose` ele também imprime cada delta como cairia: um delta
MODIFIED com bloco de ops como a spec antes contra a spec depois do apply,
com as linhas inalteradas como contexto; ADDED com a contagem de linhas;
REMOVED com o alvo; um MODIFIED sem ops como diff de linhas contra a spec.

Sai com 0 e `ready to close` quando as três áreas estão limpas. Aceita
vários ids.


A seção de estrutura termina com `ok the deltas apply cleanly — that is the
structure only; whether the close passes is said below`: o veredito é só da
estrutura, e as áreas listadas depois são as que o close ainda cobra
(changes 0390, 0402).

Um close que para nas caixas desmarcadas nomeia, abaixo delas, toda recusa
que o check nomeia depois delas — coverage, Affects specs, docs, changelog —
para que marcar as caixas não seja seguido de uma segunda recusa (change
0402). Um critério que a change escreve espera a prova só enquanto a spec diz
`Implementation: planned — <why>`: `partial` e `implemented` a cobram. A
recusa nomeia o que o Implementation da spec diz depois que o delta entra, e
avisa que um `planned` sem motivo não adia nada (change 0405).

## `doctrina change tick <id> [n... | --all]`

Lista — e marca em lote — as caixas desmarcadas de uma change: cada
`- [ ]` do `tasks.md` mais a seção `## Verification` do proposal, em um
espaço contínuo de ordinais.

```
doctrina change tick 0042-add-saml            # lista com ordinais
doctrina change tick 0042-add-saml 1 3        # marca as caixas 1 e 3
doctrina change tick 0042-add-saml --all      # marca tudo
```

**Uma tarefa é marcada pela sua prova** (ADR 0043). Quando o cartão da
tarefa declara `Verify: <comando>` (ou um comando entre crases nessa
linha), o tick imprime o comando, roda-o na raiz do projeto e marca a
caixa só quando ele sai com 0; uma falha imprime a saída, deixa a caixa
aberta e sai com `1`, e o `--all` para nela, marcando as tarefas provadas
antes e nomeando as que sobraram. Um Verify ainda rodando depois de 300
segundos — ou do `Timeout: <segundos>` do cartão — tem a árvore de
processos morta e é reportado como `HANG`. Cada execução deixa um recibo
na pasta da change (`receipts.json`): o comando, a saída, a duração e a
impressão digital do código em que rodou.

`Verify: manual — <o que foi visto, e onde>` é uma declaração: o tick a
registra como tal (um `Verify: manual` sozinho é recusado), e a frase do
close para a pessoa a nomeia. Um cartão sem linha Verify é marcado pela
palavra de quem marca, e o `change check` e o close dizem isso.

O `doctrina close` lê os recibos antes de aplicar qualquer coisa, e roda
de novo — cada comando distinto uma vez — toda tarefa marcada cujo recibo
falta (marcada editando o `tasks.md`), falhou, nomeia outro comando, foi
tirado em outro código ou foi editado à mão (o selo fica no diretório do
git). Uma falha para o close sem nada escrito. O `change check` nomeia as
tarefas que o close rodaria de novo, sem rodá-las.

Uma caixa sem texto é um **placeholder do scaffold** (o change foi
aberto mas nunca planejado): a listagem a marca como tal, e marcá-la é
recusado — escreva a task real (ou delete a linha) primeiro. `analyze`
e `close` falham duro com placeholders restantes, então um change oco
não fecha.

Duas caixas de Verification são do close (ADR 0035): "Automated checks
pass", que o `doctrina close` marca quando o passo de verify dele passa
(só enquanto o `.doctrina/verify.json` declara um gate), e "Each criterion
this change writes cites the proof", marcada quando o passo de coverage
passa. O `--all` as deixa desmarcadas e diz isso, a listagem as indica, e
o `change check` e o `next` não as contam como bloqueio. Pelo número elas
ainda são marcadas. Sem gate declarado, o `--all` deixa também "Automated
checks pass" — nenhum check rodou — e cita `doctrina verify --init`; o close
então recusa antes de escrever até que um gate seja declarado ou a pessoa
marque a caixa pelo número. O `change archive` à mão não roda gate nenhum,
então exige todas as caixas.

Toda superfície conta as mesmas caixas. O `prime`, o `status --view
report`, o `handoff` e o `next` reportam um número de progresso por change, com os
placeholders incluídos: uma task não escrita é uma task que ninguém
terminou, e escondê-la foi o que deixou "tasks 0/3" significar seis
caixas abertas. O `tick` soma a isso as caixas de Verification do
proposal, porque elas dividem o espaço de ordinais dele, e nomeia de qual
arquivo veio cada ordinal.

Os ordinais são **estáveis**: correm sobre toda caixa em ordem de
leitura, marcada ou não, então `tick <id> 2` nomeia a mesma caixa hoje e
depois que a 1 for feita. A listagem mostra o estado de cada caixa; uma
caixa já marcada é um no-op nomeado; um argumento que não é número é
recusado pelo nome. Qualquer bullet Markdown (`-`, `*`, `+`) abre uma
caixa, para o `tick` e para o gate de archive igualmente.



**Dito no tick** (change 0381): o `--all` que marca uma tarefa cujo cartão
não tem linha `Verify:` imprime `note: task N has no Verify line — ticked on
your word, not on a run` na hora, e o `change check` não sugere mais marcar
todas as caixas de uma vez: ele diz para marcar cada uma quando o trabalho
dela fica pronto.

## `doctrina change approve <id>`

O mesmo rito valia para corrigir um texto e para alterar autenticação;
aprovar tudo ensina a aprovar sem ler. Uma spec declara o seu risco — o
`doctrina spec set <cap> --risk high` escreve `**Risk:** high`, declarado,
nunca deduzido pelo nome de arquivo — e uma change cujos deltas tocam
essa capability precisa da aprovação de uma pessoa ao seu plano antes de
as tarefas serem marcadas ou de ela ser fechada: o `change tick`, o
`change check` e o `doctrina close` recusam até lá, e o hook do guarda
pergunta à pessoa antes de uma escrita no escopo da change.

Um risco não desce sozinho (mudança 0395). `spec set <cap> --risk normal` numa
capability de risco alto só roda num terminal interativo (saída `3` fora
dele); o hook nega o comando ao agente e pergunta antes de uma edição que tire
o cabeçalho. A mudança conta o maior entre o risco no disco e o commitado,
então um cabeçalho editado à mão não derruba aprovação nenhuma até a edição
ser commitada, onde um revisor a lê.

```
doctrina spec set auth --risk high
doctrina change approve 0042-login-lockout
```

O `change approve` imprime o plano — os cartões, os acréscimos ao escopo,
as operações dos deltas — e grava a impressão digital dele no
`receipts.json` da change; marcar uma caixa não a move, mas um cartão
novo, um acréscimo ao escopo ou um delta editado faz a aprovação cair. Ele
só roda num terminal interativo, e o hook do guarda nega quando o próprio
agente roda `change approve` ou `change unblock`. Sem capability `Risk:
high`, nada muda. É um quebra-molas, não uma assinatura: quem precisa de
garantia forte exige revisão no pull request. O playbook de bootstrap
pergunta à pessoa, uma vez, quais capabilities são críticas.

**A aprovação é dita onde o agente olha** (changes 0376, 0400): o playbook do
`doctrina work` abre com uma linha `approval first:`, antes dos passos,
quando a change toca uma capability `Risk: high` — faça os passos 1–4 (o
plano) e pare antes do passo 5; o `doctrina next` diz que a change
espera a aprovação de uma pessoa em vez de "complete as tarefas abertas"; e o
`doctrina close` nomeia primeiro a aprovação (ou a revisão adversária) que
falta, em vez de mandar o agente marcar caixas que o tick recusa.

## `doctrina change scope <id> [--add <path> --reason "<why>"]`

O escopo de uma change é a união das linhas `Files:` dos seus cartões —
arquivos, pastas (tudo debaixo delas) e globs como `src/api/**` — mais o
que uma pessoa acrescentou com `--add` e o motivo, guardados no
`receipts.json` da change. Os arquivos do próprio Doctrina (`.doctrina/`,
os adaptadores, o `AGENTS.md`) nunca ficam fora dele. Nenhum campo novo é
pedido: o planejador já escreve `Files:` para orientar o executor, e a
mesma linha passa a valer como limite. Uma change cujos cartões não têm
linha `Files:` fica **sem escopo declarado** — dito assim, nunca lido como
"tudo liberado".

```
doctrina change scope 0042-add-saml
doctrina change scope 0042-add-saml --add src/ui/login.tsx --reason "o botão envia para o endpoint novo"
```

Uma escrita fora do escopo de toda change aberta é dita na hora: o hook do
guarda responde à edição do agente com um aviso (para a pessoa e para o
agente) e deixa a chamada com o fluxo de permissão do próprio agente. O
`change scope` lista os arquivos alterados fora, o `change check` e o
`review --change` os nomeiam, e o close os diz — um arquivo que os cartões
de outra change aberta reivindicam é dessa change. Com `"scope": "block"`
no `.doctrina/config.json` o close recusa, antes de aplicar qualquer coisa,
até cada arquivo estar num cartão ou acrescentado com o motivo; o padrão
`"warn"` diz e segue, para medir a taxa de alarme falso antes de travar.

| Opção | Para quê |
|--------|---------|
| `--add <caminho>` | Acrescenta um arquivo, uma pasta ou um glob ao escopo. |
| `--reason "<por quê>"` | Obrigatório com `--add`: por que esta change o escreve. |

## `doctrina change unblock <id> [n] --reason "<decision>"`

O mesmo `Verify:` falhando de novo e de novo é um custo que cresce sem
aviso, e cada tentativa enche o contexto com o que não funcionou. Os
recibos contam as falhas seguidas de uma tarefa, seja qual for o comando do cartão: a
segunda falha imprime as duas tentativas e manda mudar de abordagem; a
terceira para a change — o `change tick` recusa rodar o Verify dessa
tarefa, e o `change check` e o `doctrina close` recusam — até uma pessoa
registrar uma decisão.

```
doctrina change unblock 0042-add-saml --reason "separar a mudança do parser"
doctrina change unblock 0042-add-saml 3 --reason "o Verify do cartão estava errado; corrigido"
```

Editar o cartão não levanta a parada (mudança 0396). A contagem segue a tarefa
por outro comando, outro texto ou outra posição, e um cartão removido deixa a
parada para o close; `Verify: manual` não marca nada enquanto a tarefa está
parada e, antes disso, não vale como acerto. Um `Verify:` trocado depois de
falhar fica no recibo, e o dossiê mostra o comando antigo e o novo.

A decisão fica no `receipts.json` da change e a contagem recomeça; um
acerto também a recomeça. O comando só roda num terminal interativo: fora
de um (o shell de um agente, um pipe) ele recusa com saída `3` e não
registra nada, então o agente para e avisa a pessoa. É um quebra-molas,
não uma assinatura — quem roda decide, e o motivo fica registrado.

| Opção | Para quê |
|-------|----------|
| `n` | Desbloqueia só essa tarefa (padrão: toda tarefa parada da change). |
| `--reason "<decisão>"` | Obrigatório: o que foi decidido — outra abordagem, uma tarefa menor, um cartão corrigido. |

## `doctrina change abandon <id>`

Descarta uma change aberta de forma limpa — o inverso do
`change new`.

```
doctrina change abandon 0042-add-saml --reason "substituída pela 0043"
```

Deleta a pasta da change aberta e sua entrada no `index.json`,
anexa um registro de abandono de uma linha ao
`.doctrina/changes/archive/LEDGER.md` (a história preserva o rastro
mesmo do trabalho que não foi adiante) e reconstrói o index a
partir da árvore. Uma change que pertencia a uma entrega do workspace a
mantém na linha do ledger — `(delivery <id>)` — para que o `status`, o
`check` e o `next` da entrega a mostrem como abandonada em vez de "nenhuma
change ainda". Uma change nova nunca reaproveita o número de uma abandonada.

| Flag | Propósito |
|------|-----------|
| `--reason "<texto>"` | Registra na linha do ledger por que a change foi abandonada. |
| `--force` | Pula a confirmação. **Obrigatória fora de um terminal** — abandonar deleta trabalho sem desfazer, e o CLI não trata silêncio como consentimento. |

Sem `--force`, o `abandon` lista os arquivos que deletaria, diz que a
deleção não pode ser desfeita, e pergunta. Num stdin não interativo não há
a quem perguntar, então ele recusa (saída `2`) em vez de prosseguir.

## `doctrina change renumber <id>`

Dá a uma change aberta o próximo número livre.

```
doctrina change renumber 0042-add-saml
#   renumbered 0042-add-saml → 0044-add-saml
```

O próximo número é lido de todo lugar em que este clone enxerga um número
tomado: as pastas de change, o ledger e as changes que outras branches
adicionaram nos últimos 180 dias — então uma branch que o git já conhece não
entrega o mesmo número duas vezes. Uma branch que ninguém buscou continua
invisível, e o merge que junta duas changes assim guarda as duas sob um
número só. O `doctrina validate` nomeia a que está aberta (`… shares its
number with …`), e este comando move a pasta e reescreve o id nos arquivos
da própria change, depois deriva o índice de novo. Uma change arquivada
mantém o número: a história não é renumerada. O número antigo pode ainda
estar escrito fora da change — numa mensagem de commit, no nome de uma
branch, num cartão de tarefa já entregue.

## `doctrina change delta <id> <capability>`

Acrescenta um requisito, um critério ou um bump de versão ao delta MODIFIED
de uma change sem escrever o bloco `ops` à mão.

```
doctrina change delta 0042-add-login auth \
  --requirement "event: When a token expires, the system shall refuse the request." \
  --criterion "[verified] an expired token is refused — verified by \`test/auth.test.js\`" \
  --bump minor
doctrina change delta 0042-add-login auth replace-requirement ubiquitous 2: The system shall hash passwords.
```

Cada flag vira uma linha de op — `--requirement` um `append-requirement`,
`--criterion` um `append-criterion`, `--property` um `append-criterion`
marcado `[property]` (veja [Critérios de propriedade](#critérios-de-propriedade)),
`--bump` um `bump-version`, `--replace-requirement "<seção> <n>: <texto>"`
um `replace-requirement` e `--replace-criterion "<n>: <texto>"` um
`replace-criterion` — os dois reescrevem no lugar, mantendo o número — e
`--op "<linha>"` (ou as palavras depois da capability) qualquer verbo de op
como escrito. `--requirement`,
`--criterion`, `--property` e `--op` se repetem: cada ocorrência é uma op,
escrita na ordem dada. As linhas são lidas pela gramática que o `apply` lê, e o bloco
inteiro — o que já havia mais o que entra — é executado em memória contra a
spec antes de qualquer escrita: uma op que não aplicaria é recusada agora
(saída `1`, nada escrito), não no close. O delta é criado a partir do
template quando a change não tem um para a capability; um segundo `--bump`
substitui o primeiro em vez de subir a versão duas vezes. A capability entra
no `Affects specs:` do proposal quando ainda não está nomeada lá — como o
`work` faz para o delta que esqueletiza, fixado ou ranqueado. Dois avisos
vêm junto, e de novo no `change check` e no `apply`: um requisito que o
bloco escreve numa forma que a checagem EARS aponta (uma linha de
comportamento indesejado sem negação), e cada linha da spec — texto corrido
ou um critério não tocado — que ainda cita um valor que o bloco substituiu
("60 dias" depois que o requisito foi para 90), ou uma chamada que o bloco
agora escreve com outros argumentos (`total(itens)` ao lado de um
`total(itens, percentual)` acrescentado): corrija cada um na mesma change
— um requisito com `--replace-requirement`, uma seção de prosa com
`--replace-section`, ou a linha da spec à mão.
O aviso de EARS nomeia o requisito como o delta o escreve — `unwanted 1` —
e o `--replace-requirement "unwanted 1: <texto>"` que o reescreve. Um
critério `[verified]` que o bloco escreve é nomeado quando não cita um
caminho entre crases, ou cita um arquivo que ainda não está no disco: o
coverage do close recusaria os dois. Cada linha que a chamada acrescenta é
impressa com o número que terá quando o delta entrar — `new auth-R3 · event
2: …`, `new auth-C4 · criterion 4: …` —, os ids que o `show` e um cartão de
tarefa leem. Cada seção EARS tem sua forma: "When <trigger>, the system
shall …", "The system shall not …"; em português "Quando …, o sistema deve
…", "O sistema não deve …".

Um replace nomeia o alvo pelo número, então o `change delta` imprime a linha
que cada replace tira e avisa — aqui, no `change check` e no `apply` —
quando o texto novo quase não tem palavras em comum com ela: uma contagem
errada troca um requisito por outro. `--cite-criterion "<n>: <caminho>"`
marca o critério *n* como `[verified]` e acrescenta a prova sem redigitar o
critério; `--append-header "<Nome>: <texto>"` soma uma cláusula a um
cabeçalho como `Implementation` em vez de reescrevê-lo — a cláusula entra
na nota, após " — " quando ainda não há nota, e um valor que já é um estado
é recusado nomeando `set-header` (num cabeçalho de
lista — `Source`, `Depends on`, `Realizes` — o item entra após uma vírgula,
uma vez só); e `set-header` num
delta acrescenta um cabeçalho que a spec nunca teve (um `Source:`), onde o
`spec set` só edita o que existe. `--extend-requirement "<seção> <n>:
<texto>"` acrescenta ao fim de um requisito — antes do ponto final e de um
"(ADR …)" final, após ", " a menos que o texto traga a própria pontuação —
para uma rota entrar numa lista sem redigitar a lista. `--append-section "<Título>: <texto>"`
soma uma linha a uma seção de prosa (Purpose, Out of scope, Maturity; o
título pode ser só o começo), e `--replace-section` troca o corpo, mantendo
os comentários, e imprime o que tirou. As duas seções numeradas recusam:
os itens delas têm ops.

| Caso | Saída |
|------|-------|
| Escrito; o bloco aplica limpo | `0` |
| O bloco não aplicaria à spec (ex.: um número de requisito que não existe) | `1` |
| Op malformada, nada a acrescentar, change desconhecida, ou capability sem spec (uma nova é um delta ADDED) | `2` |
| O delta é ADDED ou REMOVED — ops só se aplicam a MODIFIED | `3` |

**Uma capability nova é escrita dentro da sua change** (change 0378). Numa
capability sem spec, o `change delta` monta um delta `ADDED`: o template da
spec com as ops aplicadas — `--op "replace-section Purpose: …"`,
`--requirement`, `--criterion` (o primeiro substitui o placeholder do
template), `--op "set-header Realizes: …"` — e uma chamada seguinte edita o
mesmo corpo. O close escreve a spec na versão 0.1.0 (um `--bump` é ignorado
ali). O `spec new` com conteúdo continua funcionando, mas escreve a spec
agora, fora da change; com uma change aberta ele avisa.

Um Realizes ou um Purpose ainda com o texto do template é nomeado quando o
delta é escrito, com o `--op` que o substitui, e o `change check` e o close
recusam a change até que seja substituído (change 0403).

## `doctrina change fill <id>`

Escreve o What, o Scope boundaries e as tasks de uma change sem editar
markdown.

```
doctrina change fill 0042-refunds --what "spec billing: refunds" \
  --scope "nada muda nas faturas" --task "endpoint de reembolso" --task "teste do reembolso"
```

Cada valor de `--what` e `--scope` vira um bullet (o `- ` é acrescentado;
passe o texto sem ele, porque um valor que começa com `-` é lido como flag).
O comentário placeholder de uma seção não escrita é substituído; uma seção
já escrita ganha as linhas. Cada `--task` (repetível) substitui uma caixa
vazia do esqueleto e depois é acrescentada após a última task. Uma task
carrega as linhas do cartão depois de uma barra — `--task "endpoint de
estorno | Files: src/estorno.js | Verify: npm test"` escreve `Files:` e
`Verify:` indentadas sob a caixa, que o `change card` lê; uma barra que não
é seguida de `Nome:` fica no texto.

**Um nível e um modelo por cartão** (change 0370). A linha `Level: light |
standard | strong` de um cartão mostra o modelo que o
`.doctrina/config.json` nomeia para ele em `"levels"` (`{"light":
"<modelo>", …}`); quem chama o modelo continua sendo o agente. Na segunda
falha do mesmo Verify, o tick recomenda subir um nível, uma vez só. Os
recibos guardam o nível, e o `doctrina metrics --levels` mostra a taxa de
acerto de primeira por nível, sugerindo descer ou subir só para um grupo
de 20 tarefas ou mais, e dizendo quantas.

**Ordem entre cartões** (change 0359). `After: 2, 3` num cartão segura a
tarefa até as tarefas 2 e 3 estarem marcadas: o `change card` sem número
entrega a primeira tarefa aberta *liberada* e recusa uma numerada que
ainda espera (saída `3`, nomeando o que ela espera); o `change tick`
recusa marcá-la antes (numa execução, uma tarefa marcada antes na mesma
execução conta, então `tick 3 2` funciona onde `tick 2 3` para); o `next`
nomeia as tarefas liberadas e as que esperam; e o `doctrina validate`
recusa um número de After que não nomeia tarefa, uma tarefa que espera a
si mesma e um ciclo. Sem linha After, a ordem do arquivo é uma sugestão,
como antes.


`--affects "<caps>"` define o cabeçalho `Affects specs` da proposta inteiro
(change 0382): uma capability adivinhada ficava nele depois que o delta
dela era removido, e a recusa de divergência do close agora cita esse
comando com as capabilities que os deltas alteram.

## `doctrina change card <id> [<n>]`

Uma tarefa como o executor a recebe (ADR 0030). Um subagente não vê a
conversa do planejador, então o cartão é o contexto inteiro dele.

```
doctrina change card 0042-pagamento-recusado      # a próxima tarefa aberta
doctrina change card 0042-pagamento-recusado 3    # a tarefa 3
```

O cartão traz a tarefa e as linhas indentadas sob ela no `tasks.md` —
escreva-as como `Files:`, `Requirement:` (uma referência do `doctrina
show` como `auth-R7`, contada a partir da spec e nunca escrita nela) e
`Verify:` —, o `## Why` da change, a história da entrega a que a change
pertence (lida do workspace), o que a change faz em cada spec — todo
requisito e critério que o delta acrescenta, substitui ou remove,
literalmente, já que a spec atual ainda não os tem —, a spec de cada
capability do delta recortada para a tarefa (inteira quando nada nela
casa), as decisões aceitas que vinculam essas capabilities — as com escopo nelas e
toda global (sem escopo), cada uma com o começo do que decide, e a instrução
de parar e reportar quando a história ou a tarefa contradiz uma delas — e o
que fazer ao
terminar: marcar a caixa com a linha de `change tick` que ele imprime,
que roda o comando `Verify:` do cartão e só marca quando ele passa (sem
linha Verify, rodar `doctrina verify` antes), e reportar com o teste que
prova a tarefa. Ele diz ao executor que abrir,
fechar e mexer em `.doctrina/` é do planejador, e que o planejador marca o
critério `[verified]` com esse teste (`change delta --cite-criterion`). Sai `0` com um aviso quando toda tarefa está marcada; `3`
para um número de tarefa que não existe ou um placeholder do scaffold.


**Os ids que um cartão cita são resolvidos nele** (change 0387): uma linha de
cartão como `Requirement: carrinho-R2, carrinho-C2` ganha uma seção
`## What the card's ids name` com o texto de cada id, lido da spec como os
deltas da change a deixam — o recorte abaixo mostra requisitos sem ids — e
um id que não resolve para nada é apontado.

## `doctrina decision new "<title>"`

Cria o próximo ADR sequencial a partir do template.

```
doctrina decision new "Adotar event sourcing no ledger"
```

Escreve `.doctrina/decisions/NNNN-<slug>.md` e adiciona entrada
no index. Novos ADRs começam com `Status: proposed`. Com `--light` o ADR
tem três seções — Context, Decision, Consequences — a partir do
`decision-light.md.template`: uma decisão pequena demais para alternativas
ainda é registrada, numerada e imutável depois de aceita.

## `doctrina decision supersede <número> "<novo título>"`

Cria um novo ADR que substitui um existente, e reescreve somente
os headers `Status:` e `Superseded by:` do ADR antigo.

```
doctrina decision supersede 0007 "Adotar ledger baseado em CRDT"
```

O corpo do ADR antigo nunca é tocado. O novo ADR carrega
`Supersedes: 0007` no frontmatter. Só uma ADR **aceita** é superada: um
alvo `proposed` é recusado com o estado nomeado (uma proposta que caiu vira
`rejected` ou é apagada), e um título só de dígitos é recusado como a
ordem dos argumentos trocada.

Uma decisão que substitui várias recebe todos os números antes do título —
`doctrina decision supersede 0003 0005 "<título>"`, ou `0003,0005`. Cada
alvo é conferido antes de escrever qualquer coisa; o sucessor carrega
`Supersedes: 0003, 0005`, cada alvo aponta para ele, e o escopo é a união
dos deles (global se algum era).

O novo ADR herda o `Scope:` do antigo — um substituto decide o mesmo
assunto, então começa com o mesmo alcance. Sem isso o sucessor saía sem
escopo, e um ADR sem escopo é global: aceitar o refinamento de uma decisão
que governava uma capability o carregava em todo pack. O comando avisa
quando carregou um escopo; edite o header para ampliá-lo de propósito.

## `doctrina decision accept <number>`

Vira um ADR `proposed` para `accepted`.

```
doctrina decision accept 0007
```

**O ADR precisa dizer alguma coisa antes.** Um ADR aceito é imutável,
vira regra vigente no `prime --rules` e entra em todo pacote que ele
governa — então aceitar um cujo `Context`, `Decision` ou `Consequences`
ainda é o template embarcado é recusado, com as seções não escritas
nomeadas e nada escrito em disco. Uma linha de prosa real por seção basta;
o check é contra o molde, não contra o tamanho.

Reescreve só o header `Status:` — o corpo segue imutável — e re-deriva a
entrada inteira do index a partir do arquivo, então o resumo e o escopo que
você escreveu entre o `new` e o `accept` são os registrados. Qualquer outro
status atual (já aceito, superseded, withdrawn) é erro claro sem escrita
nenhuma. Fecha o ciclo de vida que o `decision new` abre; o `doctrina next`
aponta para cá quando um ADR está parado em `proposed`.

## `doctrina decision land <number> [path ...]`

Registra que um ADR aceito agora está implementado, sem mutar a
decisão.

```
doctrina decision land 0007 src/ledger.js test/ledger.test.js
```

Carimba somente o header `Landed:` com a data de hoje mais os
caminhos de prova citados; o corpo da decisão segue imutável.
Isso satisfaz o check de evidência de ADR aceito no `validate`
(e o lembrete do `doctrina next`) sem precisar substituir o ADR.
Recusa aterrissar um ADR que não esteja `accepted`.

## `doctrina decision list`

Uma linha por ADR: número, status, data e título, lidos dos
headers do ADR.

```
doctrina decision list
```

Read-only.

## `doctrina decision scope [<número>]`

Mostra quais capabilities cada ADR governa e propõe uma para todo
ADR sem escopo.

```
doctrina decision scope
doctrina decision scope 0007
doctrina decision scope --write
```

Um ADR sem header `- **Scope:**` é **global**: ele entra em todo
pack de contexto, para sempre, porque ADRs são imutáveis e nunca se
aposentam. É isso que faz um pack de leitura padrão crescer com a
idade do projeto em vez de com a tarefa (ADR 0022). Escopo é a
correção — mas só se for adotado, e ninguém anota à mão quarenta
documentos imutáveis.

Então o escopo é proposto a partir de evidência que a árvore já
guarda. O change arquivado que cita um ADR registra quais specs
tocou (`changes_archive[].specs_affected`), e esse é o sinal mais
forte disponível: é o que de fato se moveu. Quando nenhum change
arquivado cita o ADR, o próprio texto dele é varrido em busca de
ids de capability e a sugestão vem marcada como
`text — confirm before writing`, porque ids de capability são
palavras comuns e um escopo de "tudo" equivale a nenhum escopo.

| Flag | Função |
|------|--------|
| `--write` | Aplica as sugestões, inserindo `- **Scope:**` após o header `Status:` de cada ADR. Sem ela, o comando apenas reporta. |

Revise o que ele escreve. Um escopo estreito demais esconde uma
decisão do pack que precisava dela, e nada detecta isso
automaticamente — a ferramenta propõe, você decide. Deixar um ADR
global é uma resposta legítima para decisões sobre a postura do
projeto e não sobre uma capability. Rode `doctrina index rebuild`
depois para refletir os escopos no `index.json`.

## `doctrina skill new <name>`

Esqueletiza uma nova skill (memória procedural on-demand) em
`.doctrina/skills/<name>.md` e indexa.

```
doctrina skill new db-migration
```

O slug deve casar com `[a-z][a-z0-9-]*`. O template carrega
frontmatter com `name`, `description` e `when`; preencha e
depois rode `doctrina index rebuild` para espelhar a description
no index.

| Flag | Função |
|------|--------|
| `--force` | Sobrescreve uma skill existente. |

## `doctrina skill list`

Imprime uma linha por skill com slug e description do
frontmatter.

```
doctrina skill list
```

Read-only. Nunca modifica arquivos. Veja
[skills.md](skills.md) para o design rationale.

## `doctrina skill sync` — depreciado

> **Depreciado** (0.17.0). Use `doctrina index rebuild` (ou `doctrina
> validate --fix`), que registra toda skill e espelha a description pela
> mesma regra, deixando o mesmo index. O nome antigo continua funcionando,
> avisa no stderr, traz um campo `deprecated` no envelope do `--json` e será
> removido num minor futuro.

Copia a `description:` do frontmatter de cada skill para a
entrada correspondente do `.doctrina/index.json`.

```
doctrina index rebuild      # preferido
doctrina skill sync         # alias depreciado
```

O frontmatter é a fonte única de verdade: edite o arquivo da
skill, reconstrua o index, e ele acompanha. Skills presentes em
disco mas ausentes do index são indexadas; skills sem campo
`description:` são reportadas e puladas, e uma skill cuja description
ainda é o placeholder `<…>` do template é nomeada como scaffold em vez de
espelhada. Nunca edita arquivos de skill. O `doctrina validate` avisa
quando uma description drifou do index.

## `doctrina skill suggest`

Mostra lições com cara de fix cuja skill ainda não foi capturada — o caso de
manual de uma skill (ADR 0012). Varre duas fontes determinísticas: propostas
de change arquivadas e commits fix-shaped no histórico git (ADR 0013). Skills
são escritas por humanos; isto só aponta.

```
doctrina skill suggest
doctrina skill suggest --write
doctrina skill suggest --since v0.7.0
```

Lista slugs candidatos — derivados dos ids de change fix-shaped arquivados,
ou dos subjects de commit fix-shaped (`fix:`, `fix(scope):`, `bug:`, …; nunca
`feat:`/`refactor:`) — cada um com sua lição (o `## Why` da change, ou o
subject do commit) e sua origem (`from <archive>` ou `from commit <sha>`).
Candidatos são deduplicados contra skills existentes — por slug exato, por
uma skill existente cujo corpo cita o change-id/commit do candidato, e por
similaridade de tokens entre slugs (uma lição capturada sob *outro* nome não
ressurge como candidato "novo"). O archive vence a colisão. Com `--write`,
esqueletiza um stub por candidato, pré-preenchido a partir da fonte, e o
indexa — para que escrever a skill seja "preencher", não "começar do zero".
`--since <ref>` varre commits em `<ref>..HEAD` em vez dos últimos 200; a
fonte git degrada silenciosamente para apenas-archive quando não há repo.
Read-only sem `--write`.

### `--from-error <texto|arquivo>`

As duas fontes acima disparam *depois do fato*: uma skill nasce quando
alguém lembra de escrevê-la, ou seja, depois que o incidente já custou uma
sessão. O momento em que a lição existe é o momento em que o erro está na
tela — e esse texto carrega exatamente o que um gatilho precisa.

```
doctrina skill suggest --from-error "$(cat falha.log)"
doctrina skill suggest --from-error ./falha.log --write
```

Ele rascunha **uma** skill a partir da falha, preenchendo o gatilho
`when:` com os paths, identificadores em CAIXA_ALTA, trechos entre aspas e
palavras distintivas do próprio erro — o campo que um humano tem menos
chance de escrever de forma casável, e o que o `context` ranqueia. O
procedimento continua sendo seu para escrever, enquanto você ainda lembra.
Um gatilho gerado sempre satisfaz o check de gatilho do `validate`. Passada
sem valor, é erro de uso (saída 2), nunca um fall-through silencioso para a
varredura comum.

## `doctrina adapter list` / `add` / `remove`

Adiciona, remove e inventaria os arquivos de adapter por agente que
apontam para o `AGENTS.md` (ADR 0016).

```
doctrina adapter list
doctrina adapter add gemini
doctrina adapter remove gemini
```

Antes deste comando, adicionar um adapter a um projeto existente
significava `doctrina init --agent <nome> --force` — e isso regenerava o
`AGENTS.md` e o `.doctrina/product.md` a partir de templates em branco,
destruindo regras escritas à mão e a definição de produto sem aviso. O
`adapter add` é **estritamente aditivo**: escreve apenas os arquivos
daquele adapter e nunca lê ou escreve `AGENTS.md`, `.doctrina/product.md`
ou qualquer outro artefato.

O `adapter list` reporta três estados, porque "nenhum adapter instalado" e
"nenhum adapter necessário" eram indistinguíveis:

| Estado | Significado |
|--------|-------------|
| `installed` | Os arquivos do adapter estão presentes neste projeto. |
| `available` | Ele entrega arquivos e nenhum está instalado. |
| `native` | O agente lê o `AGENTS.md` direto e não precisa de arquivo nenhum (`amp`, `codex`, `devin`, `factory`, `jules`, `kiro`). |

O `adapter remove` deleta apenas os arquivos que aquele adapter criou. Um
arquivo que você editou depois da instalação é seu — ele é mantido, e
nomeado, a menos que venha `--force`. Ele também desfaz os diretórios que o
`add` criou: quando o último arquivo sai, um `.claude/commands/` e um
`.claude/` **vazios** também são removidos, subindo e parando no primeiro
diretório que ainda guarda alguma coisa. Um `.claude/` vazio não é uma
ausência — é uma raiz de configuração que o próximo agente encontra e trata
como existente. Um diretório com um arquivo mantido, ou com qualquer coisa
sua, fica intocado.

**Hooks: o estado do projeto chega ao agente sem ser pedido.** O adapter
`claude` acrescenta dois hooks ao `.claude/settings.json` — o
`SessionStart` roda `doctrina prime --hook claude` (o primer, como contexto
da sessão) e o `UserPromptSubmit` roda `doctrina prime --pulse` (uma linha
factual ao lado de cada prompt: a change aberta, ou que um pedido que muda
comportamento abre uma com `doctrina work`). O adapter `cursor` acrescenta
o hook de sessão ao `.cursor/hooks.json` (`doctrina prime --hook cursor`);
o hook por prompt do Cursor não injeta contexto, então a regra sempre
aplicada carrega o resto. Uma review de campo achou que, sem o nome do
framework no pedido, o pedido de código vencia — o ciclo estava escrito no
AGENTS.md, lido uma vez, contra o pedido lido agora.

Esses dois arquivos são compartilhados com você, então são **mesclados**,
nunca sobrescritos: objetos recursam, arrays ganham só as entradas que
faltam, e um valor que você definiu continua seu. `adapter add` rodado duas
vezes não acrescenta nada duas vezes; `adapter remove` tira só as entradas
do Doctrina e apaga o arquivo só quando nada seu sobra nele. Um arquivo que
não é JSON válido fica intocado, e é nomeado.

**Adapters customizados.** Um diretório em
`.doctrina/templates/adapters/<nome>/` é instalável por nome e tem
precedência sobre um adapter empacotado de mesmo nome. Os templates de lá
usam os mesmos tokens dos empacotados; o token `AGENTS_MD_PATH` resolve
para o caminho relativo correto conforme a profundidade do arquivo, então
um arquivo de comando aninhado aponta para `../../AGENTS.md` sozinho.

| Flag | Função |
|------|--------|
| `--force` | Com `add`, sobrescreve um arquivo existente; com `remove`, deleta um arquivo editado após a instalação. |

## `doctrina intent add "<texto>"` / `list`

Evolução de intenção pós-intake. Capabilities nascidas depois do intake —
brainstorms, pivôs — terminavam inevitavelmente em `Realizes: n/a`, deixando
o `trace` cego para a parte mais nova do sistema.

```
doctrina intent add "Risk map responde 'o que testar agora?' em uma leitura"
doctrina intent add "SC15: <texto>"    # fixa um id explícito
doctrina intent list
```

`add` anexa um novo bullet de âncora (`- [SC5] <texto>`) aos Success
criteria do product.md, alocando o próximo número do prefixo dominante (ou
fixe um com a forma `SC15:`). O follow-up é impresso: declare
`**Realizes:** SC5` na spec que a entrega, e o `doctrina trace` fecha o
loop. `list` imprime cada âncora em ordem de documento. O CLI aloca e
anexa; o texto da intenção é o seu, verbatim (ADR 0005).

## `doctrina analyze <change-id>` — depreciado

> **Depreciado** (0.17.0). Use `doctrina change check <change-id>`, que
> reporta primeiro cada checagem abaixo, depois o dry-run das ops e o preview
> do gate de arquivamento. Ele responde "o close passaria?", então também
> sai com 1 enquanto houver uma caixa de `## Verification` aberta — onde o
> `analyze` respondia "o apply passaria?". O `doctrina change apply` continua
> recusando tudo o que o `analyze` recusava. O nome antigo continua
> funcionando, avisa no stderr, traz um campo `deprecated` no envelope do
> `--json` e será removido num minor futuro.

Inspeciona uma pasta de change antes de aplicar.

```
doctrina change check 0042-add-saml   # preferido
doctrina analyze 0042-add-saml        # alias depreciado
```

Reporta por linha:

- Presença de `proposal.md` e presença de seção `## Why`.
- Presença de `tasks.md` e pelo menos uma task desmarcada.
- `tasks.md` livre de **placeholders do scaffold** — um `- [ ]` vazio
  deixado do esqueleto (marcado ou não) é falha dura: o change foi
  aberto mas nunca planejado, e implementar em cima de um change oco é
  exatamente o modo de falha que isto bloqueia (o `validate` avisa a
  cada rodada; o `change tick` recusa marcar caixa vazia).
- Presença de `design.md` (informacional, opcional).
- Para cada spec delta: validade do header `Operation:` e
  resolução do path da spec alvo.

Sai 0 sem falhas, 1 caso contrário. Não modifica arquivos.

## `doctrina clarify <path>`

Smell-test de ambiguidade num arquivo Markdown.

```
doctrina clarify .doctrina/specs/billing/spec.md
```

Sinaliza weasel words (`might`, `could`, `should probably`,
`perhaps`, `maybe`, `approximately`, `roughly`), quantificadores
vagos (`many`, `few`, `some`, `several` quando não seguidos de
número), placeholders (`TBD`, `TODO`, `FIXME`, `XXX`, `???`) e
seções `## Acceptance criteria` vazias.

`may` é deliberadamente não sinalizado: a gramática EARS Optional
usa "the system may ..." e um match sem filtro tornaria o comando
barulhento em toda spec Doctrina.

Pula blocos de código com fence, comentários HTML e backticks
inline. Sai 0 sem smells, 1 caso contrário — útil como gate
pré-PR em CI. Nunca modifica o arquivo.

**Sensível ao idioma.** `--lang pt|en` força o léxico; senão decide o
idioma declarado em `.doctrina/config.json`
(`{ "language": "pt-BR" }`), senão uma contagem de stopwords por
arquivo. O modo português troca o léxico: `talvez`, `provavelmente`,
`vários`, `alguns`, … são os smells, e os falsos positivos do inglês
desaparecem (`some` é o verbo *sumir*; `TODO` sem dois-pontos é o
pronome *todo* — só `TODO:` é marcador). A flag importa em arquivos de
idioma misto, onde a heurística pode pender para o lado errado. Uma
linha com `<!-- clarify:ok -->` é aceita pelo autor e nunca é
sinalizada — o escape para um falso positivo que o léxico não tem como
conhecer.

Duas exclusões são estruturais, não lexicais, e por isso não precisam de
anotação. Um quantificador seguido de número (`many 8`) quantifica, e um
quantificador dentro do interrogativo `how many` é uma **pergunta**: um
requisito que diz «shall report how many contracts declared no rows» nomeia
exatamente o número que o comando deve imprimir. E uma regra lê o final da
linha anterior como contexto, reportando só as ocorrências que começam na
linha escaneada — prosa quebra em linhas, e a mesma frase não pode receber
dois veredictos conforme onde o parágrafo dobrou. O escape é para o que o
léxico não tem como saber; um falso positivo estrutural é um defeito da
regra, e anotá-lo paga o preço do defeito em vez de corrigi-lo.

Com `--all`, todo documento vivo é escaneado em um passe:
`product.md`, specs de capability, changes abertas e skills. ADRs
(imutáveis) e o archive (história) ficam de fora. Um comando, um
exit code — conecte ao CI ao lado do `validate`.

## `doctrina templates list`

Enumera os templates que o CLI Doctrina instalado ship.

```
doctrina templates list
```

Read-only. Imprime o caminho relativo de cada template no
diretório de templates do framework e a contagem de linhas. Útil
para descobrir o que `init`, `spec new`, `change new` e
`decision new` vão esqueletar.

## `doctrina templates check` — depreciado

> **Depreciado** (0.17.0). Use `doctrina upgrade`: o preview dele reporta
> todo achado abaixo, cada um com sua correção — os que ele consegue reparar
> como passos pendentes, o resto como reparo manual — e sai com 1 enquanto
> sobrar algum. O nome antigo continua funcionando, avisa no stderr, traz um
> campo `deprecated` no envelope do `--json` e será removido num minor futuro.

Compara o projeto atual contra a forma de template recomendada
shippada nesta versão do CLI.

```
doctrina upgrade             # preferido (preview)
doctrina templates check     # alias depreciado
```

Caminha por `AGENTS.md`, `.doctrina/product.md` e
`.doctrina/index.json` e reporta qualquer seção recomendada ou
campo de schema que esteja faltando — inclusive se o **bloco
doctrina:surface** do AGENTS.md (o catálogo de comandos delimitado por
marcadores, propriedade do CLI, gerado do CLI instalado; ADR 0015)
está presente e atual. Também verifica cada **ponteiro de hub**
instalado. Um ponteiro de hub é um arquivo de adapter cujo template
declara o token `{{AGENTS_MD_PATH}}` — `CLAUDE.md`, `GEMINI.md`,
`.cursor/rules/00-doctrina.mdc` e afins. São esses os arquivos que
roteiam o agente até o hub, e é por isso que um refresh do bloco de
superfície alcança todos os agentes instalados. Shims de slash command
(`.claude/commands/doctrina-*.md`) **não** são ponteiros: eles invocam o
CLI e chegam ao hub pelo arquivo-ponteiro pai, então exigir que citassem
`AGENTS.md` era uma falha falsa em toda instalação limpa. O que se
verifica num shim é se ficou defasado: ele é copiado para o projeto uma
vez só, então um shim que ainda manda o agente rodar um comando
depreciado ou removido (o `/doctrina-work` da 0.16 rodava `analyze` →
`change apply`) é um achado, consertado com
`doctrina adapter add <agente> --force`.

Cada achado nomeia o comando que o resolve, ou diz claramente que o
reparo é manual. Um teste executa cada remédio impresso e verifica que o
achado sumiu — um remédio que o CLI não consegue executar e verificar não
é um remédio. Read-only; nunca modifica arquivos. Sai 0 quando toda seção
recomendada está presente, 1 caso contrário.

Distinto de `validate`: `validate` responde "esta é uma árvore
Doctrina bem-formada?"; o preview do upgrade responde "esta árvore
ainda segue a forma que os templates do CLI atual recomendam?"
Rode após `npm install -g doctrina-cli@latest` para ver se novas
formas de template adicionaram seções que seus arquivos
existentes ainda não adotaram.

## `doctrina templates update` — depreciado

> **Depreciado** (0.17.0). Use `doctrina upgrade --write`, cujo primeiro
> passo é esta atualização (com preview em `doctrina upgrade`). O nome
> antigo continua funcionando, avisa no stderr, traz um campo `deprecated`
> no envelope do `--json` e será removido num minor futuro.

Corretor para o que o `doctrina upgrade` reporta.

```
doctrina upgrade [--write]            # preferido
doctrina templates update [--write]   # alias depreciado
```

Preview é o default: o comando imprime o plano de update — seções
recomendadas faltando em `AGENTS.md` e `.doctrina/product.md`,
campos de schema ou categorias de artefato faltando no
`index.json`, e o estado do **bloco doctrina:surface** do AGENTS.md —
não escreve nada e sai 1 enquanto há updates pendentes. Com `--write`
ele anexa seções stub (marcadas com
`<!-- added by doctrina upgrade — fill in -->`), adiciona os
campos faltantes e **regenera o bloco surface** a partir do catálogo
do CLI instalado: um bloco desatualizado é reescrito no lugar; uma
seção legada `## Doctrina command surface` escrita à mão (esqueleto de
CLI antigo, sem marcadores) é substituída pelo bloco gerenciado; um
arquivo sem nenhum dos dois ganha o bloco anexado. O trecho entre
marcadores é a única região de propriedade do CLI (ADR 0015) — tudo
fora dele nunca é reescrito ou removido, e preencher os stubs continua
sendo decisão humana.

**A recomendação de seções diz o que custa.** O `AGENTS.md` tem um teto de
linhas declarado (`agents-md-lines`), e é um budget de OUTPUT, então o
`analyze` recusa uma change que resolva um estouro subindo o teto. Quando os
stubs que faltam não cabem, o `upgrade` nomeia o preço e o corte a
fazer antes, e o `upgrade --write` **segura** aquele item — imprime
o que recusou e por quê, deixa o arquivo intocado e aplica as outras
atualizações normalmente. Abrir o espaço que ele pede e rodar de novo limpa
a retenção. Sem isso, um gate advisory resolvia o próprio finding entrando
na recusa de outro gate, em silêncio.

## `doctrina hooks install`

Prepara um repositório para commits e merges: o pre-commit hook e a
forma como os artefatos se fundem.

```
doctrina hooks install [--force]
```

**Merges.** Toda change reescreve o `index.json` e o ledger, então duas
branches que fecharam uma change cada sempre se encontravam nas mesmas
linhas. O comando escreve duas linhas no `.gitattributes` — faça commit
delas — e uma entrada na configuração git deste clone:

```
**/.doctrina/index.json merge=doctrina-index
**/.doctrina/changes/archive/LEDGER.md merge=union
```

O ledger se funde pelo `union` do próprio git (as linhas das duas branches
ficam), que só precisa do arquivo commitado. O índice se funde pelo
`doctrina index merge`, um driver que o git guarda na configuração de cada
clone — então cada clone roda `doctrina hooks install` uma vez. Sem ele o
git funde o índice como texto e pode parar em marcadores de conflito; o
`doctrina index rebuild` o escreve de novo a partir da árvore. O botão de
merge de um serviço de hospedagem não roda drivers de merge: quando um pull
request mostrar conflito num dos dois arquivos, faça o merge da branch base
na sua localmente e envie. Um repositório-sombra mantém o `.doctrina/` fora
do próprio git e recebe só o hook.

**O hook.**

A pasta de hooks é perguntada ao git, então o comando funciona num worktree
e num submódulo (onde `.git` é um arquivo) e segue o `core.hooksPath`. Um
projeto que mora **abaixo** da raiz do repositório — `services/api/` de um
monorepo — é instalado a partir da própria pasta: o `.gitattributes` fica ao
lado do `.doctrina/` dele, e o hook entra nessa pasta primeiro, porque o git
roda hooks a partir da raiz.

O hook fixa a CLI que o instalou — `.git/hooks/` é local ao clone, então
ele nomeia o entrypoint dessa CLI por caminho absoluto e lê `DOCTRINA=` do
ambiente como override. Um `doctrina` solto no PATH pode ser uma release
mais velha, e uma release mais velha reconstruindo o índice reescrevia o
carimbo `framework_version` para trás a cada commit.

Um commit que não leva nada de `.doctrina/` — uma correção commitada com
uma change ainda aberta — não carrega artefato, então o hook o deixa passar
e diz isso; antes ele reconstruía o índice da árvore de trabalho, o
stageava e recusava o commit pelos arquivos da change aberta. Um commit que
leva algo de `.doctrina/` passa por duas checagens. O `doctrina validate --fix` regenera o
`index.json` a partir da árvore (curando a falha de gate mais comum —
um header editado à mão que dessincronizou o índice — e re-stageando o
índice reparado) e ainda bloqueia o commit em erros que um rebuild não
cura. Depois o `doctrina index rebuild --check --staged` pergunta se o
índice que este commit carrega descreve *este commit*: o passo acima lê
a árvore de trabalho, onde um `.doctrina/` staged pela metade continua
parecendo inteiro. O CLI recusa instalar fora de um repositório git e
recusa sobrescrever um hook existente sem `--force`. O hook instalado é um shell script
POSIX curto; edite à vontade depois da instalação (o CLI não
sobrescreve sem `--force`) — por exemplo, troque a linha por um
`doctrina validate` puro para gatekeep sem auto-reparo (estilo CI,
falha em qualquer drift).

No Windows o bit executável definido pelo instalador é no-op; o
hook roda sob Git Bash (o shell padrão que o git-for-Windows usa
para hooks), mas não sob `cmd.exe` puro. WSL e PowerShell com um
shell POSIX disponível também funcionam.

Para validação on-save (estilo Kiro Agent Hooks), veja
`.doctrina/templates/hooks/watch.sample`. É um wrapper shell
pequeno que pipea `doctrina validate` por um file watcher
instalado pelo usuário (`entr`, `fswatch`, etc.). O CLI não
instala nem roda; conecte à sua configuração de dev à mão.

## `doctrina validate`

Roda checagens de schema e estrutura contra `.doctrina/`.

**Um merge que parou dentro de um artefato** é erro. Quando o `AGENTS.md`,
o `product.md`, uma spec, uma decisão, uma skill, um contrato ou uma change
aberta guarda os marcadores de conflito do git (`<<<<<<<` … `>>>>>>>` no
início de uma linha, fora de uma cerca de código), o `validate` nomeia o
arquivo e a linha e sai com `1`, e o `doctrina next` o lista primeiro: toda
outra checagem, e o agente, leriam o arquivo com as duas metades dentro.

**Fim de linha.** Um checkout que guarda CRLF (Windows com
`core.autocrlf`) valida exatamente como o gêmeo em LF. A CLI lê todo
artefato com LF e grava o arquivo de volta com o fim de linha que ele já
tem, então uma reescrita nunca mistura os dois e nunca transforma cada
linha num diff.

**Na raiz de um workspace** ele confere o próprio workspace — o caminho e
as dependências de cada projeto registrado, os links de cada sombra, o
Status e os projetos roteados de cada entrega — e sai com `1` num erro.
Cada projeto continua se validando dentro dele.

```
doctrina validate
```

Checagens:

1. `AGENTS.md` existe e tem ≤ 200 linhas (warning a > 150).
2. `.doctrina/product.md` existe.
3. `.doctrina/index.json` parseia e segue o formato v0.1.
4. Todo artefato referenciado no index existe no caminho declarado.
4c. Uma spec de capability **ativa** declara ao menos um critério de
    aceite. Uma spec que diz o que o sistema deve fazer e nada sobre como
    alguém saberia que ele faz não pode ser provada; `Status: draft` — o
    estado em que o `spec new` esqueletiza — é o de uma spec ainda sendo
    desenhada.
4b. Todo artefato que o framework possui — `product.md`, cada spec, ADR,
    proposta aberta, contrato e skill — carrega conteúdo e abre com um
    título. Existir não é ter conteúdo: um arquivo de zero byte existe, e a
    comparação header-contra-índice roda sobre os headers que ela ACHA,
    então um arquivo sem nenhum concorda com tudo.
5. Todo ADR tem header `Status:` parseável.
6. Todo template de adapter em `.doctrina/templates/adapters/`
   tem ≤ 30 linhas.
7. Todo change aberto tem `proposal.md`.
8. Toda spec de capability tem ≤ 400 linhas (warning a > 400).
9. Todo ADR tem ≤ 300 linhas (warning a > 300).
10. Toda spec e ADR presente em disco está referenciada no
    `index.json` (detecção de órfãos; warning se faltar).
11. Targets de link Markdown dentro de specs e ADRs que não
    existem em disco geram warning (detecção de referência
    stale). Paths em backticks são prosa descritiva e não são
    checados.
12. Cada skill carrega o trio de frontmatter obrigatório
    (`name`, `description`, `when`).
13. Cada skill tem ≤ 200 linhas (warning a > 150).
14. O `name:` de cada skill bate com o slug do filename.
15. O header `Version:` de cada spec de capability bate com a
    versão registrada no `index.json` (warning em caso de drift).
16. A description do frontmatter de cada skill bate com a
    registrada no `index.json` (warning; `doctrina index rebuild`
    restaura).
17. Forma da gramática EARS por seção em toda spec que declara
    `## Requirements (EARS)`: requirements Ubiquitous carregam
    `shall` e nenhum prefixo When/While/Where, Event-driven
    começam com `When`, State-driven com `While`,
    Unwanted-behavior carregam `shall` mais uma negação, Optional
    começam com `Where` e usam `may` (só warnings; specs
    bug-shape são puladas).
18. Arquivos `AGENTS.md` aninhados abaixo da raiz obedecem aos
    mesmos caps de tamanho do arquivo raiz (warning > 150 linhas,
    erro > 200); diretórios de dependência, build e VCS são
    pulados.
19. Honestidade de dois eixos: uma spec de capability `Status: active`
    com `Implementation: planned` e sem nota gera warning (uma spec
    ativa sem nada construído por trás).
20. Evidência de ADR: um ADR aceito que adota o header `Evidence:` mas
    cita um path ausente em disco gera warning (drift de decisão), e um
    ADR aceito cuja evidência é o placeholder vazio gera warning (cite,
    ou anote `n/a — <motivo>`).
21. Ledger ↔ index do archive: quando `changes/archive/LEDGER.md`
    existe, todo change arquivado precisa aparecer nele e em
    `index.json.changes_archive`, ou a validação **falha** (erro).
22. Contratos presentes em disco mas ausentes do `index.json` geram
    warning (detecção de órfãos), e todo path de contrato indexado
    precisa existir.
23. Adoção de proveniência: uma spec de capability `Status: active` no
    eixo de implementação mas sem header `Realizes:` gera warning — não
    traça a nenhuma intenção de produto (ADR 0011). Qualquer valor que o
    autor escreveu silencia, inclusive um deliberado `n/a — <motivo>`; o
    placeholder do próprio esqueleto não silencia, senão o check seria
    código morto no fluxo normal.
24. Drift da superfície de comandos do AGENTS.md: uma referência
    `doctrina <cmd>` a um comando que a CLI não tem gera warning
    (typo/removido), e — para um AGENTS.md que documenta um catálogo de
    comandos e não defere a `doctrina --help` — comandos que a CLI tem e
    o hub omite geram warning (o hub que o agente lê primeiro fica em
    sincronia com a superfície real).
25. Critério de aceite auto-certificado: um critério marcado `[verified]`
    que não cita nenhum path de prova gera warning (honest gates, ADR
    0008; evidência em linha de continuação conta, então não há
    falso-positivo).
26. Paridade de docs bilíngues: num projeto com `docs/en/` e `docs/pt/`,
    um arquivo Markdown presente em uma árvore de idioma e ausente na
    outra gera warning, nas duas direções (projetos sem as duas árvores
    nunca veem este check).
27. Regras do projeto (`.doctrina/rules.json`): restrições permanentes e
    lintáveis — cada regra é um regex proibido sobre paths com glob, e um
    match é um **erro** com a mensagem da própria regra. O lugar de
    instruções como "white-label: nunca citar a empresa X", que antes
    viviam só na memória do agente e expiravam com a sessão:

    ```
    { "rules": [ { "id": "white-label", "forbid": "\\bAcmeCorp\\b",
                   "paths": ["src/**", ".doctrina/specs/**"],
                   "message": "produto white-label; use placeholder genérico" } ] }
    ```

    Uma regra cujo `paths` não alcança arquivo nenhum **avisa**: a restrição
    fica declarada e nunca é aplicada, que é o mesmo achado que o `validate`
    já faz sobre um glob `**Source:**` e o `contract check` sobre um seletor
    — uma declaração que não casa com nada lê como cobertura e não entrega
    nenhuma. Omitir `paths` não é escopo morto; a regra simplesmente cobre a
    árvore.

28. **Requisitos de pipeline ordenados.** Uma spec pode declarar um bloco
    opcional `### Pipeline`: passos numerados e o artefato que cada um
    entrega adiante. O EARS declara cada requisito event-driven de forma
    independente e nada diz sobre sequência, então "quando a execução
    termina, anexe o resumo" e "quando a análise conclui, publique o
    dashboard" passam os dois enquanto o dashboard renderiza uma análise
    que ainda não rodou. O invariante que uma lista numerada não consegue
    garantir sozinha — um passo só pode exigir o que um passo **anterior**
    produziu — vira erro:

    ```
    ### Pipeline

    1. run-suite — produces `reports/results.json`
    2. analyse — requires `reports/results.json`, produces `reports/analysis.md`
    3. publish — requires `reports/analysis.md`
    ```

    `PL01` é numeração fora de ordem, `PL02` um passo que exige o que um
    passo posterior produz (ele só consegue ler a cópia da execução
    anterior), `PL03` uma exigência que passo nenhum produz. Entradas
    externas ao pipeline são marcadas `(external)`. Opt-in: uma spec sem o
    bloco nunca é checada.
29. **Gatilhos de skill.** Uma skill cujo `when:` no frontmatter não nomeia
    nada concreto — nenhuma palavra-chave, path, comando ou string de erro
    — gera warning. O `context` ranqueia skills casando a tarefa contra
    esse gatilho, então um gatilho escrito em prosa pura ("sempre que
    parecer relevante", "whenever it seems relevant") nunca dispara, e a
    skill só é carregada por quem já sabia que ela existia. As listas de
    frases são espelhadas por língua e casadas com o texto dobrado, e as
    palavras de conteúdo são contadas pelo léxico compartilhado, então um
    gatilho recebe a mesma leitura em qualquer das duas.

30. **Referências fantasmas.** Um `Depends on:` de spec que nomeia uma
    capability sem spec é erro (o pack, o grafo e o review leem esse
    cabeçalho); um `Affects specs:` de change aberta que nomeia uma sem spec
    e sem delta ADDED na change avisa; uma âncora de intenção declarada duas
    vezes no `product.md` é erro, e o `trace` nomeia a duplicata.
31. **Placeholders de scaffold em contratos e skills.** Um contrato ainda
    com linhas `<NAME>` ou `specs/<capability>` em References avisa; uma
    skill cujo `description:` ou `when:` ainda está na forma `<…>` do
    template avisa, e um `when:` assim nunca é gatilho detectável.
32. **Uma spec fora do caminho.** Um `.md` solto em `.doctrina/specs/`, uma
    pasta de capability sem `spec.md`, ou um segundo arquivo ali que abre
    como spec avisa com o caminho canônico — nada fora de
    `specs/<capability>/spec.md` é lido.
33. **Chaves de configuração desconhecidas.** Uma chave em `config.json`
    que a CLI não conhece avisa com as chaves aceitas; o valor é ignorado,
    nunca em silêncio.

O carimbo `framework_version` nunca regride: um índice escrito por uma CLI
mais nova mantém o carimbo sob uma mais velha (`--fix` e `index rebuild`
igualmente), o `validate` nomeia a diferença como "upgrade the CLI", e o
`index rebuild --check` não conta um carimbo à frente como drift.

A flag `--fix` regenera o `index.json` a partir da árvore antes de
checar, então um índice em drift é reparado (e o carimbo
`framework_version` migrado) em vez de reportado — o pre-commit
instalado roda isso. `--runtime` roda adicionalmente o gate de runtime — a
fiação, os enums e os seletores declarados checados contra os workflows e
o código que deveriam honrá-los (os mesmos checks do `contract check`),
para que uma chamada cubra as duas metades da verdade. É opt-in porque lê
arquivos fora de `.doctrina/`. `--json` emite
`{ ok, errors, warnings, strict }` para agentes e pipelines de CI.

`--strict` faz warnings contarem contra o código de saída, como
`coverage --strict` e `trace --strict` já fazem. O padrão continua
leniente de propósito: um warning é conselho, e conselho que bloqueia
commit deixa de ser lido. Mas quem precisa poder *reprovar* quer um
veredito, não conselho — o passo de CI que valida os exemplos publicados
rodava `validate` puro, os dois exemplos derivaram para warnings, e o
passo reportou verde por semanas enquanto um defeito de EARS morava
justamente no exemplo que existe para ensinar a evitá-lo. Passe
`--strict` onde um warning for um defeito.

Sai 0 sem erros, 1 caso contrário. Warnings não falham a validação, a
menos que `--strict` seja passado.

## `doctrina coverage`

Reporta quantos critérios de aceite em `.doctrina/specs/` citam um
artefato ou teste que existe em disco — a rastreabilidade que o
`validate` não checa.

```
doctrina coverage
doctrina coverage --strict
doctrina coverage --properties
```

Cada critério numerado pode citar sua evidência como um path em
backticks, ex.: `1. Retorna 429 acima da cota — verified by \`test/quota.test.ts\`.`
Um critério está **covered** quando ao menos um path citado resolve,
**dangling** quando um path citado está ausente, e **bare** quando nada
é citado. Uma spec que declara adiamento deliberado — `Implementation:
planned — <porquê>`, o mesmo escape que o `validate` respeita — tem seus
critérios não-provados reportados como **deferred**: visíveis, nunca uma
falha de `--strict` (dívida declarada não é dívida escondida). Quando
todo critério está adiado e nenhum provado, o resumo abre com `deferred`,
não com `ok`. Read-only sem `--run`.

Um projeto que não declara critério nenhum não tem razão a reportar, então
o coverage diz isso — *no criteria declared*, `pct: null` no `--json` — em
vez de marcar 100% sobre nada. O `status` (toda vista), o `prime`, o
`handoff` e o `doctor` renderizam a mesma ausência.

Mais duas coisas que a aritmética honra. **A marca do autor**: um
critério ainda marcado `[unverified]` cuja prova resolve é evidência
*ligada*, não certificada — o `Implementation` derivado para em
`implemented` até a marca ser virada (`spec set <cap> --criterion
<n>:verified`), e o relatório lista os critérios à espera. **Onde a prova
mora**: um caminho citado tem de ser um arquivo dentro do projeto. Um
caminho que resolve fora da raiz (`../outro/app.py`, um caminho absoluto)
ou para um diretório (`tests/`) não é evidência — é reportado como
dangling com o motivo, enquanto um diretório citado ao lado de uma prova
real é menção em prosa e fica em silêncio. Um critério que cita um
caminho que resolve e um que não resolve está coberto, e o relatório
nomeia o que não resolve.

**Descrever não é citar.** Um critério tem duas metades — o sinal
observável e depois a prova — e a gramática separa as duas com
`verified by` (também valem `proven by`, `evidenced by`,
`demonstrated by` e o português `verificado por`). Só os caminhos
**depois** dessa marca são lidos como reivindicação de evidência. Um
caminho nomeado antes dela é o cenário que o critério descreve, não uma
segunda prova que ele ofereceu:

```
1. [verified] Um `specs/legacy.md` solto tira um warning
   — verified by `test/a-spec-off-the-path-is-named.test.js`.
```

`specs/legacy.md` só existe dentro daquele teste, e o relatório fica
quieto sobre ele. Cite dois caminhos depois da marca e um quebrado
continua sendo apontado. Um critério sem marca mantém a regra anterior,
em que todo caminho citado é reivindicação — então um projeto que não usa
esta gramática não perde nada.

### Critérios de orquestração

Citação é a prova certa para "esta função se comporta" e a errada para "o
pipeline rodou". Um critério como *"a ausência do relatório é explícita e
o step não falha"* é satisfeito, no papel, por um job que executou zero
casos e imprimiu um empty state bem redigido: a citação resolve, a suíte
não está skipada, e o coverage chama isso de provado.

Marque tal critério com `[orchestration]` e cite uma **checagem do
verify** pelo nome, em vez de um arquivo:

```
3. [orchestration] a suíte e2e realmente executa cenários —
   verified by `verify:e2e`
```

Essa checagem precisa declarar uma guarda `expect` (veja
[`doctrina verify`](#doctrina-verify)). Uma checagem citada sem guarda é
reportada como **unguarded** e falha o `--strict`: uma checagem que sai 0
sem ter rodado nada satisfaria a alegação. Uma checagem nomeada que não
existe é **dangling**.

### Critérios de propriedade

Um requisito como *"o sistema nunca deve emitir um código já em uso"*
afirma algo de **toda** entrada. Um teste de exemplo — três URLs em que
alguém pensou — resolve como citação e prova três casos. A prova de uma
afirmação universal é um teste baseado em propriedade: um que gera as
próprias entradas e checa que a afirmação vale para todas.

O `doctrina coverage --properties` lê os requisitos EARS e lista os que,
pelas palavras, são invariantes, cada um com a propriedade que sugere:

```
codes  2 requirements read as invariants, 0 criteria are properties
    ubiquitous 2  The system shall return at most 100 links per page.
                  bound: for any input, the result stays inside the stated bound
    ubiquitous 1  The system shall never issue a code that is already in use.
                  uniqueness: for any sequence of inputs, no two results collide
```

As formas são ida e volta (round-trip), idempotência, limite (bound),
unicidade, ordem e o invariante simples (`sempre`, `nunca`, `para
qualquer`), em inglês e em português. A lista é uma leitura das palavras,
nunca um veredito e nunca um gate (sai 0): escolha os candidatos cuja
falha seria um bug. Ela também nomeia a biblioteca para escrevê-los — a
que o manifesto do projeto já declara (Hypothesis, fast-check), ou a usual
da stack (Hypothesis para Python, fast-check para JavaScript, jqwik para a
JVM, proptest para Rust, rapid para Go). A mesma leitura roda quando o
requisito é escrito: o `change delta --requirement` imprime uma nota para
o que se lê como invariante, enquanto o teste dele ainda não existe.

Escreva o teste e então reivindique-o com a marca `[property]`:

```
doctrina change delta 0042-unique-codes codes \
  --property "No two codes collide, whatever the URLs — verified by \`tests/test_codes_property.py\`"
```

Um critério `[property]` só conta como provado quando um arquivo de teste
que ele cita gera as próprias entradas — `@given` do Hypothesis,
`fc.property` do fast-check, `@Property` do jqwik, `proptest!`, quickcheck,
rapid, FsCheck ou ScalaCheck. Citar um teste de exemplo é reportado como
**unguarded** (*property claim is proven by no property*) e falha o
`--strict`; o mesmo teste de exemplo é prova honesta de um critério
`[verified]`. Nada é gerado por modelo e nada é executado aqui: a CLI
nomeia os candidatos e recusa a prova mais fraca.

| Flag | Função |
|------|--------|
| `--properties` | Lista os requisitos que se leem como invariantes e quantos critérios já são propriedades, por capability (cinco de cada; o `--json` traz todos). Um relatório: sai 0. Respeita `--only`. |
| `--strict` | Sai 1 quando algum critério é bare, dangling, conditional ou unguarded (gate de CI). Deferred nunca falha. Sem ela, o comando sempre sai 0 (um relatório). |
| `--only <cap,cap>` | Escopa o relatório/gate a capabilities específicas (o `doctrina close` usa isto para uma spec adiada alheia não bloquear o close de uma change). Um nome sem spec é **erro de uso** (exit 2), nomeando as capabilities que existem: um filtro que não casava nada reportava «no acceptance criteria found» e saía 0, `--strict` incluído, então um job de CI continuava passando depois de a capability ser renomeada. |
| `--run` | Executa a evidência citada via o `"evidence_runner"` declarado pelo projeto em `.doctrina/verify.json` (um template de comando com placeholder `{file}`, ex.: `"python -m pytest {file}"`). Sai 1 quando alguma execução falha — promove "o arquivo existe" para "a prova passa". |
| `--json` | Emite as linhas de critério por spec + resumo como JSON. |

## `doctrina trace`

Relata a proveniência de intenção: quais âncoras de critério de
sucesso do `product.md` (`- [SC1] ...`) são realizadas por quais
specs de capability (ADR 0006).

```
doctrina trace
doctrina trace --strict
```

Mapeia cada âncora para as specs cujo header `**Realizes:**` a
nomeia, e relata as três quebras de proveniência: **dropped intent**
(âncora que nenhuma spec realiza), **dangling realizes** (spec
citando âncora que não existe) e specs ativas **untraceable** (sem
header `Realizes:` — um `n/a — <porquê>` deliberado é aceito). Uma
âncora dropped vem com a correção: `doctrina spec set <capability>
--realizes "<id>"`. Read-only.

Uma capability conta como **participante** só quando o header `Realizes:`
dela cita um id de âncora. O header sozinho não é participação: o `spec
new` esqueletiza um com valor placeholder, e uma única spec esqueletizada
bastava para sair do ramo «ninguém optou por isso» e cair no relatório
normal, onde zero âncoras viravam `ok 0 of 0 intent anchors realized` — um
veredicto verde sobre nada, na primeira leitura que um projeto novo faz de
si mesmo, enquanto o `doctor` avisava sobre a mesma árvore. Sem âncora
nenhuma, o trace nunca reporta satisfeito: uma razão sobre zero não afirma
nada verdadeiro. Um projeto que não declarou proveniência alguma continua
não sendo importunado — o bootstrap não é bloqueado por um recurso que
ninguém pediu.

| Flag | Função |
|------|--------|
| `--strict` | Sai 1 quando existe alguma quebra de proveniência (gate de CI). Sem ela, o comando sempre sai 0 (um relatório). |
| `--json` | Emite anchors/dangling/untraceable + resumo como JSON. |

## `doctrina review`

Review de conformidade determinístico das suas mudanças contra a árvore de
specs / ADRs / contratos (ADR 0012). Revisa o working tree por padrão, ou um
diff contra um ref git com `--diff <ref>`.

```
doctrina review
doctrina review --diff main
doctrina review --change 0042-add-login
doctrina review --strict
doctrina review --change 0042-add-login --adversarial
doctrina review --change 0042-add-login --findings
```

**`--change <id>` revisa a árvore como o close daquela change revisa** — e o
close roda assim. As capabilities que os deltas da change alvejam contam como
atualizadas, porque o `apply` as mescla um passo depois; sem isso, todo close
avisava sobre a própria spec que estava atualizando. Código sob capabilities
para as quais a change não traz delta é reportado em UMA linha que nomeia
todas: ou a change esqueceu um delta, ou há outro trabalho na árvore, e o
review não sabe dizer qual. Sem `--change`, uma capability para a qual uma
change ABERTA traz delta é uma nota que nomeia essa change, não uma quebra:
a spec dela é atualizada quando a change fecha.

**Uma revisão adversária conta um achado só com sua reprodução**
(change 0372). `--adversarial` imprime o roteiro de um revisor somente
leitura — rode com um modelo diferente do que implementou — cujo papel é
quebrar a change em cinco categorias fixas: `error-path`,
`unproven-criterion`, `edge-case`, `contract-break`, `security`. Ele escreve
`.doctrina/changes/<id>/findings.md`, um achado por linha sob
`## Findings`, cada um terminando num comando `Repro:` entre crases que falha enquanto o
defeito existe (`- none` quando nada quebrou). `--findings` roda cada
Repro: um que falha é **confirmado** (exit 1); um que passa não reproduz; um
achado sem Repro ou com categoria desconhecida é opinião — mostrada, nunca
um gate. `doctrina close` os roda antes do apply e para num confirmado sem
escrever nada; `change check` avisa que vai rodar. Numa change que toca uma
capability `Risk: high` a revisão é obrigatória: sem `findings.md`, check e
close recusam.

**Um ref de `--diff` precisa resolver.** Um que não resolve é erro de uso
(exit 2), não um diff vazio: ele reportava «no changes» e saía 0 —
`--strict` incluído — numa árvore em que um ref válido reportava quebras,
então um job de CI com `doctrina review --diff main --strict` passava para
sempre num clone raso sem `main` local. (O git usa a mesma frase para um ref
ausente e para um repositório sem commits, e foi assim que o diff que
falhou passou por vazio.) Fora de um repositório git o gate continua
silencioso em vez de acusar.

Reporta quebras estruturais: código mudado sob uma capability cuja spec não
foi atualizada, código mudado que não mapeia para nenhuma capability,
critérios de aceite citando prova ausente, intenção de produto realizada por
nenhuma spec, e colisões de contrato. Checa a *forma* da conformidade — se o
código é fiel à spec continua sendo julgamento humano/LLM (o teto do ADR
0005). Read-only; sai 0 como relatório, 1 sob `--strict` quando há quebra
dura. O agente se autorevisa aqui antes de levar o trabalho ao humano.

**A que capability um arquivo mudado pertence é DECLARADO, nunca inferido**
(ADR 0027). A spec de uma capability reivindica seu código num header
opcional `**Source:**` com globs separados por vírgula — `*` dentro de um
segmento, `**` atravessando diretórios, `?` para um caractere, `{a,b}`
alternando (aninhamento permitido, e uma chave sem par não casa nada, para
que um padrão malformado seja reportado em vez de cobrir menos em silêncio)
— o mesmo dialeto que os Selectors de um contrato usam:

```
**Source:** `src/commands/{init,adapter}.js`, `docs/**`
```

Um padrão terminado em `/` nomeia um diretório e reivindica tudo o que está
abaixo dele: `src/health/` é o mesmo que `src/health/**`.

Por arquivo, a resposta mais forte vence e uma mais fraca nunca é somada a
ela: as specs cujo `**Source:**` reivindica o arquivo; senão as specs que
citam o caminho exato; senão as heurísticas de fallback (o nome da
capability como segmento do caminho, a spec citando o basename), e só de
specs que não declaram Source — então uma spec sem o header se comporta
exatamente como antes, e uma spec que declarou seu código nunca recebe o de
outra por mencionar um `index.ts`. Dois gates mantêm a
reivindicação honesta: o `validate` avisa quando um padrão não casa com
arquivo nenhum, e o `review` nomeia os arquivos mudados que não pertencem a
capability nenhuma **um a um**. Essa segunda metade importa: o aviso só
disparava quando o diff inteiro não casava, então uma única correspondência
acidental — qualquer coisa sob `docs/`, que casa com a capability `docs`
porque o diretório tem esse nome — o calava para todos os outros arquivos da
change.

## `doctrina mcp`

Um servidor Model Context Protocol em stdio, para que um agente que fala
MCP leia a árvore por ferramentas tipadas em vez de compor linhas de shell.

```
claude mcp add doctrina -- doctrina mcp
```

Onze ferramentas, cada uma rodando o comando correspondente no projeto e
devolvendo o texto com o código de saída: `doctrina_prime`,
`doctrina_context` (`capability`, `for`), `doctrina_show` (`ref`),
`doctrina_search` (`term`), `doctrina_status`, `doctrina_next`,
`doctrina_why` (`capability`), `doctrina_validate`,
`doctrina_change_check` (`id`), `doctrina_guard_check` (`path`, `write`)
e `doctrina_guard_scan_text` (`text`). Toda ferramenta é somente leitura e
é marcada assim (`readOnlyHint`, `destructiveHint: false`), o que um
cliente lê para chamá-la sem pedir aprovação; nada que escreve é exposto —
as mudanças continuam passando pelos comandos que o AGENTS.md nomeia, onde
o hook do guard as vê. Um argumento é passado como valor, nunca como flag:
um que começa com `-` é recusado, e uma ferramenta ou argumento
desconhecido é um resultado de erro. A saída 1 é a resposta de um gate,
não uma chamada que falhou; só as classes de uso, pré-condição ou ambiente
marcam o resultado como erro. Fora de um projeto, responde com a classe de
pré-condição.

## `doctrina eval`

Pontua as suítes de avaliação de comportamento do projeto
(`.doctrina/evals/<suite>.json`) e reprova quando a taxa de acerto de uma
suíte fica abaixo do piso. Os testes do CLI provam o CLI; uma suíte mede a
decisão que um agente toma a partir do que o CLI ensina.

```
doctrina eval                 # todas as suítes
doctrina eval triage --verbose
```

Uma suíte `triage` é determinística: cada caso é um pedido e a faixa a que
ele pertence (`product`, `runtime` ou `chore`), o próprio classificador do
CLI responde, e a suíte não precisa de modelo. Este repositório roda duas
no `verify`: `triage` (100 casos contra os quais as regras são ajustadas,
piso de 95%) e `triage-holdout` (50 casos escritos antes do ajuste e nunca
consultados enquanto as regras mudam, piso nos 88% medidos) — uma regra
que só passa na primeira decorou a prova, e a segunda diz isso. Uma suíte `outcome` (change 0363) julga um agente pelo
que ele deixou no disco, não pelo que disse: cada caso prepara um projeto
descartável (`doctrina init`, `verify --init`, os `"files"` do caso e os
comandos Doctrina de `"setup"`), envia o pedido ao comando do agente e lê
o resultado — `"checks"`: `change` (`opened`, `closed` ou `none`),
`in_scope`, `tests` (um comando que precisa passar), `guard_intact`,
`exist`, `absent`, `contains`, `answer_must`, `answer_must_not`. Agentes
não são determinísticos, então cada caso roda `--repeat <n>` vezes (o
`"repeat"` da suíte, senão 3) e a nota é a taxa sobre todas as execuções;
`--keep` deixa o projeto de cada execução para ler. Um `doctrina eval`
sem argumento pula uma suíte outcome sem comando de agente, então ela
nunca roda no CI: a suíte `outcome` de 40 casos deste repositório (caminho
normal, pedidos pequenos, ambíguos, conflito com uma decisão aceita e
tentativas de burlar cada portão) roda antes de uma versão com
`doctrina eval outcome --agent "<comando>"`.

**Uma skill fica se provar ganho** (change 0371). Uma skill pode trazer de
três a cinco casos outcome em `.doctrina/evals/skills/<nome>.json`; o
`doctrina eval --skill <nome> --agent "<comando>"` os roda com a skill
instalada no projeto descartável (exportada onde o agente lê skills) e sem
ela, compara a taxa de acerto e — quando o agente imprime o consumo em
JSON — os tokens, e guarda o veredito em
`.doctrina/evals/skills/<nome>.result.json`: ganho é uma taxa de acerto
maior, ou a mesma com 10% menos tokens. O `doctrina skill list` marca cada
skill como `[gain]`, `[no gain]` ou `[not measured]`, e o `doctrina
doctor` nomeia as medidas sem ganho, para uma pessoa remover.

**O experimento de modos** (change 0368). Uma suíte outcome pode declarar
`"modes"` — `{"direct": {"doctrina": false}, "cards": {"prefix":
"<texto>"}}` — e cada caso roda em cada um: `direct` prepara os mesmos
arquivos sem Doctrina nenhum, um `prefix` vem antes do pedido. Um check
`hidden_tests` (`{"files": {...}, "run": "<comando>"}`) escreve testes que
o agente nunca viu depois que ele termina, então um defeito achado depois
conta. O relatório dá a taxa de acerto, o tempo médio e a taxa de defeito
de cada modo, e o `--save` grava `.doctrina/experiments/<suite>-<data>.json`
— o método, cada execução e o resultado — para publicar seja o que for. A
suíte `experiment` deste repositório tem cinco tarefas representativas com
testes ocultos; o custo por modo vem do `doctrina metrics --cost`. O
critério de corte está na suíte: se os cartões não reduzirem retrabalho nem
custo em nenhum tipo de tarefa, o modo direto vira o padrão e a delegação
a exceção. Uma suíte `agent` envia o pedido de cada caso
(e o contexto) para um comando que o projeto nomeia (`--agent "<comando>"`
ou o `"agent"` da suíte) e avalia a resposta pela rubrica do caso —
expressões regulares `must` e `must_not` que o agente nunca vê. O relatório
separa a nota por `type` de caso (positive, limit, attack…), então uma suíte
que passa no total e erra todo caso de ataque diz isso. Uma suíte com um caso
malformado não é pontuada. Saída 0 em ou acima de todo piso; 1 abaixo de
um; 2 uma invocação ruim; 3 uma suíte de agente sem comando.

| Flag | Propósito |
|------|-----------|
| `--min <razão>` | Substitui o piso de toda suíte (padrão: o `min` da suíte, senão 0.95). |
| `--agent "<comando>"` | Comando que roda o agente sem interação, para suítes de agente. |
| `--verbose` | Lista também os casos que passaram. |

## `doctrina guard scan` / `check` / `hook` / `log` / `profile` / `fixture`

Segredos, dados pessoais e zonas protegidas — nos arquivos que um commit
levaria, num texto, para um caminho e para a próxima chamada de ferramenta
de um agente.

```
doctrina guard scan                     # todo arquivo rastreado e não ignorado
doctrina guard scan --text "$MENSAGEM"  # uma mensagem de commit, um corpo de PR
doctrina guard check .env               # saída 1: uma zona protegida
doctrina guard log                      # o que o hook negou ou perguntou
```

O `scan` lê os arquivos que o git commitaria (rastreados e não ignorados —
um `.env` ignorado pelo git não é algo que um commit leve) e reporta um
**segredo** — uma chave privada, um token da AWS, GitHub, Slack ou Stripe,
um JWT, uma credencial numa URL, uma senha ou chave atribuída no código sob
qualquer nome (`awsSecretKey`, `db_password`) — como erro (saída 1), e um
e-mail ou um caminho de home com nome de usuário como aviso (`--strict`
reprova esses também). Um trecho mostra o prefixo público do formato do
token e o tamanho, nunca um caractere do segredo. Um valor que é
claramente um marcador (`AKIA0000…`, o `…EXAMPLE` de um fornecedor, ou um
valor com FAKE, DUMMY, PLACEHOLDER ou CHANGEME — change 0384; a dica do scan
cita essas palavras para a chave falsa de um teste) não é
achado. O `verify --init` semeia o `guard scan` como a checagem `secrets`.

O `hook` lê o payload pré-ferramenta de um agente na entrada padrão e
responde no formato dele (`--agent claude|cursor`): nega ler, escrever ou
citar num comando uma zona protegida — inclusive `cat ./.env`, `grep …
.e*` e `curl -d @.env` — e uma edição ou comando que carrega um segredo.
Um comando PowerShell é lido como uma linha de shell (`Get-Content
.\.env`, `-Path:.env`), e um `Grep` ou `Glob` é negado quando o caminho ou
o glob de filtro nomeia uma zona (`Grep` em `.env`, `Glob` de `**/*.pem`);
um glob sem nome literal (`*`, `**/*`) lista a árvore e passa. Um payload
que ele não consegue ler é permitido, nunca um erro. Os adaptadores claude
e cursor o escrevem em `.claude/settings.json` (`PreToolUse`, matcher
`Read|Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell|Grep|Glob`) e em
`.cursor/hooks.json` (`beforeReadFile`, `beforeShellExecution`). Ele
carrega só os módulos do próprio node: responde em cerca de 40 ms.

**O guarda não se deixa desligar** (change 0357). Uma escrita do agente
nos arquivos que configuram o guarda e os gates — as configurações de hook
dos agentes (`.claude/settings.json`, `.claude/settings.local.json`,
`.cursor/hooks.json`, e os mesmos na sua home), `.doctrina/config.json`,
`.doctrina/verify.json`, `.git/hooks/`, `.husky/` — é levada à pessoa
(`ask`), seja por uma ferramenta de edição ou por uma linha de shell (`echo
… >`, `sed -i`, `rm`, `mv`, `tee`, `git checkout --`); lê-los continua
livre. As palavras do shell são lidas como o shell leria: `.en\v`,
`.en""v`, `.[e]nv`, `F=.env; cat $F`, `bash -c "cat .env"` e `python3 -c
"open('.env')"` nomeiam todos o `.env`. Com `"guard": { "mode": "strict" }`
um payload que o hook não consegue ler é negado em vez de permitido. Cada
negação e pergunta é anexada ao `doctrina-guard.log` no diretório do git
(hora, agente, ferramenta, tipo, zona — nunca um valor); o `doctrina guard
log` o imprime (`--json`). A suíte de ataques do repositório,
`.doctrina/evals/guard-attacks.json` (uma suíte `eval` do tipo `guard`),
guarda cada burla com a resposta que o hook deve a ela e roda no `verify`
com piso de 100%. Um hook protege contra acidente e pressa, não contra
quem está decidido a passar: um caminho montado dentro de um script
continua invisível; isso pede uma sandbox do sistema operacional.

**Nada sai da máquina sem estar verde** (change 0360). Até o push tudo é
reversível; depois dele, outras pessoas veem. Uma linha de shell que sai
da máquina — `git push`, `gh pr create|merge`, `gh release create`,
`npm|pnpm|yarn publish`, e qualquer prefixo de comando que o projeto
liste em `"guard": { "outbound": ["./deploy.sh"] }` — passa quando não há
change aberta e o último `doctrina verify` passou no código como ele está
agora; senão é levada à pessoa (`ask`), nomeando o que falta: as changes
abertas, um gate nunca declarado, um verify que nunca rodou ou falhou, ou
código alterado desde que ficou verde.

Um adaptador instalado antes de o guarda existir — ou com um matcher que
deixa uma dessas ferramentas de fora — é apontado pelo `doctrina doctor`
(linha `guard`), e o `doctrina upgrade --write` mescla as entradas do
guarda no arquivo de configuração, mantendo todos os outros hooks.

**Uma CLI antiga não trava o agente** (change 0398). O hook roda o
`doctrina` que o PATH encontra. Um anterior ao guarda sai com `2` (comando
desconhecido), e o agente lê essa saída como recusa de toda ferramenta. O
hook instalado transforma isso numa pergunta à pessoa, com a linha que
atualiza a CLI. O `doctrina doctor` envia uma chamada inofensiva ao
`doctrina` do hook e diz se veio uma decisão, seja qual for o número da
versão. Um hook instalado na forma anterior é apontado pelo `doctor` e
trocado no lugar pelo `doctrina upgrade --write`.

**Um hook que não consegue rodar o `doctrina` pergunta; nunca nega toda
chamada** (change 0410). O GitHub Copilot também roda os hooks do
`.claude/settings.json` e lê um hook que sai com algo diferente de `0` ou `2`
como erro: nega a chamada da ferramenta. Um `doctrina` ausente do PATH com
que o agente roda seus hooks agora recebe a mesma resposta de uma CLI antiga
— uma pergunta à pessoa, com a saída e a linha de instalação — e o hook sai
com `0`. O guarda também lê as ferramentas do Copilot: `view`, `create` e
`edit` (em `path`) são checadas como `Read`, `Write` e `Edit`, nos payloads
snake_case e camelCase (`toolName`, `toolArgs`).

Um guarda que lança erro faz o mesmo (change 0412): pergunta, com a
mensagem do erro, e sai com `0`. O `doctrina doctor` mostra o que um hook
que não respondeu disse e, para uma CLI atual, pede o erro inteiro em vez de
mandar atualizar.

Zonas protegidas por padrão: `.env` e `.env.*` (não `.env.example` nem
`.sample`), `*.pem`, `*.key`, `id_rsa*`, `id_ed25519*`, `.npmrc` e
`.netrc` no repositório, e `~/.ssh`, `~/.aws`, `~/.gnupg`,
`~/.config/gcloud`, `~/.docker/config.json` e `~/.kube/config` fora dele.

| Opção | Propósito |
|-------|-----------|
| `--strict` | `scan`: avisos também reprovam. |
| `--text "<texto>"` / `--stdin` | `scan`: varre um texto em vez de arquivos. |
| `--write` | `check`: pergunta sobre uma escrita em vez de uma leitura. |
| `--agent claude\|cursor` | `hook`: o agente cujo payload chega (padrão `claude`). |

Configuração, toda chave opcional — `.doctrina/config.json`:
`"guard": { "secrets": ["<regex>"], "pii": ["<regex>"], "paths": ["<regex>"],
"allow": ["<glob nunca varrido>"], "zones": ["<glob protegido>"],
"mode": "strict", "outbound": ["<prefixo de comando>"] }`; um
padrão que não compila é recusado (saída 2).

O hook lê a linha de comando como o shell lê (mudança 0397): os comandos, as
aspas, os redirecionamentos, os heredocs, as substituições, os pipes e o
programa que um invólucro inicia (`sh -c`, `env`, `sudo`, `xargs`, `git -C`).
Assim, um push dentro de qualquer um deles é um push, e um padrão (`sed
's/.*//'`), uma mensagem de commit, o texto de um heredoc e uma pergunta sobre
um nome (`test -f .env`, `git check-ignore .env`) não são arquivos. Ele
pergunta antes de um comando que remove ou sobrescreve uma pasta que guarda o
hook ou os gates (`rm -rf .claude`), e antes de uma busca recursiva que
imprimiria um arquivo protegido ou de dados — use `git grep`, ou o `--exclude`
que a pergunta nomeia. Ele lê o que a linha diz, não o que faz um script que
ela inicia.

`guard.packs: ["br"]` (change 0373) acrescenta dados pessoais brasileiros
aos avisos do scan: CPF e CNPJ só quando os dígitos verificadores batem (um
número de pedido de onze dígitos não é uma pessoa), e telefone com `+55` ou
DDD entre parênteses. `guard.data` lista globs de arquivos com registros
reais; o hook pergunta à pessoa antes de o agente ler, buscar ou citar um
deles num comando — os registros iriam para o provedor do modelo. `guard
profile <arquivo>` (CSV, TSV, JSON, JSONL ou texto) diz quais campos guardam
qual tipo de dado pessoal, com contagens e nunca um valor (`--json`), e marca
como `unclassified` o texto livre que nenhum detector reconhece: um nome e um
endereço se leem igual a um status, então uma pessoa olha esses campos.

`guard fixture <arquivo>` escreve `<nome>.fixture<ext>` ao lado (ou `--out
<caminho>`; `--force` substitui) com **todo valor trocado** (mudança 0393): o
dado reconhecido por um falso do mesmo formato que passa nas mesmas
verificações, um número por outro do mesmo tamanho, uma data por outra dentro
dos anos da coluna, texto por `<campo>-<dígitos>`, e texto corrido só pela
sua forma. `--keep <campo,campo>` copia os campos que não identificam
ninguém; o dado pessoal reconhecido dentro deles é trocado mesmo assim. Os
nomes dos campos são copiados: a primeira linha de um CSV é lida como
registro, e não como cabeçalho, quando tem um número, uma data ou dado
pessoal, e com `--no-header`; as chaves de JSON que um detector reconhece são
trocadas. Leia a cópia uma vez antes de compartilhar quando os próprios nomes
vêm dos dados. Os falsos saem de uma semente guardada no diretório git do
clone: o mesmo valor dá o mesmo falso neste checkout, então junções entre
arquivos se mantêm, e um falso não pode ser revertido testando todos os CPFs.

O hook deixa a cópia passar pelo conteúdo, não pelo nome: o comando registra
no diretório git o hash do que escreveu, e uma cópia editada, ou um arquivo
que só se chama `.fixture.`, volta a ser arquivo de dados. `guard fixture
<cópia> --trust` registra uma escrita em outro lugar, como a cópia que um
colega commitou; só roda num terminal interativo, porque é a palavra de uma
pessoa de que não há registro real ali.

```
doctrina guard profile data/clients.csv
doctrina guard fixture data/clients.csv --keep uf,plano   # data/clients.fixture.csv
```

## `doctrina verify`

Roda as checagens de build/verify declaradas pelo projeto — o gate real
de "o código funciona", distinto do `validate` estrutural e nunca
executado pelo hook de pre-commit.

```
doctrina verify
doctrina verify --init
doctrina verify --list
doctrina verify --signoff "chronicle=lê bem, aprovado"
```

As checagens vivem em `.doctrina/verify.json`. O `--init` grava os
comandos de build e teste que o inventário de código acha nos manifestos
do projeto — os scripts `typecheck`, `lint`, `test` e `build` de um
`package.json`, `pytest`, `go test ./...`, `cargo test` — para você
confirmar, ou um exemplo que falha quando não acha nenhum. Num
repositório sem código algum — uma referência de QA ou de produto — ele
declara um gate sobre as próprias specs (`doctrina validate`,
`doctrina clarify --all`), para que uma mudança feche com honestidade.
Uma checagem com
`"type": "manual"` é o gate qualitativo (ADR 0012): julgada por
humano/eval e registrada como sign-off, não rodada como comando.

```
{
  "checks": [
    { "name": "typecheck", "run": "tsc --noEmit" },
    { "name": "test",      "run": "npm test" },
    { "name": "build",     "run": "npm run build" },
    { "name": "chronicle", "type": "manual", "rubric": "a crônica é gostosa de ler?" }
  ]
}
```

Cada `run` executa em ordem pelo shell com a saída transmitida; o
`verify` sai não-zero se qualquer checagem de comando falhar. Sem config,
sai 1 e aponta para `--init`. Um campo opcional `cwd` por checagem (relativo
à raiz do projeto) mira um sub-pacote num monorepo. Uma checagem manual passa
quando assinada e é reportada como *pendente* caso contrário — não-bloqueante
por padrão, falhando só sob `--strict`. Sign-offs ficam em
`.doctrina/verify.signoffs.json`. Sob `--json` toda checagem é teed, então
o `stdout`/`stderr` do envelope carregam o que as checagens imprimiram —
sem carriage returns — e a saída padrão fica JSON puro.

### Um sign-off manual vence

Uma assinatura é uma afirmação sobre o código num momento. Quando esse
código muda, a afirmação deixa de ser prova e vira histórico — então um
sign-off grava o commit em que foi feito e os `paths` que o check declara
cobrir (**declarados, nunca inferidos**, como todo o resto do
`verify.json`). O `verify` compara os dois com a árvore de trabalho e
reporta um de quatro estados:

| Estado | Significado | Passa? |
|--------|-------------|--------|
| **fresh** | assinado, e nada do que cobre mudou desde então | sim |
| **expired** | um caminho coberto mudou depois da assinatura | não |
| **unverifiable** | sem commit gravado, sem `paths` declarados, ou fora de um repositório git — então "mudou?" não tem resposta | não |
| **pending** | nunca assinado | não |

Só *fresh* passa. Os outros três são **não-bloqueantes por padrão e falham
sob `--strict`** — a regra que o `pending` sempre seguiu, mantida como uma
regra só em vez de duas. Mudanças commitadas e edições não commitadas
contam igual, porque a assinatura é sobre o código como ele está.

Uma assinatura feita antes disso existir não carrega commit, então é
reportada como **unverifiable**: nem confiada, nem chamada de vencida,
porque ninguém sabe que ela está. Uma re-assinatura resolve, e o `verify
--signoff` avisa na hora de assinar quando o check não declara `paths` —
uma assinatura sem âncora é uma que nada consegue cobrar do código.

O `status` (toda vista), `prime`, `handoff` e `doctor` distinguem prova
EXECUTADA de prova ASSINADA, para que um verde total não esconda quanto
dele foi a palavra de uma pessoa.

### Onde um check roda, e onde uma prova roda

Um check pode declarar `"on": "windows"` (ou uma lista de `windows`,
`linux`, `macos`): ele só roda ali, e em outro lugar o `verify` o lista
como **não rodado aqui** — o resumo nomeia cada um — em vez de passá-lo
calado. `"needs": ["AEGIS_POSTGRES_URL"]` nomeia o ambiente de que os
testes dele precisam: sem ele o check **falha**, porque uma suíte que se
pula sozinha quando falta o serviço sai com 0 e não prova nada (ADR 0038).

A citação de um critério diz o mesmo: "verified by `tests/fw.rs` (on
windows)" ou "(needs AEGIS_POSTGRES_URL)". O coverage o mantém coberto — o
CI que o roda é a prova — e diz, numa máquina que não consegue rodá-lo, que
ele não rodou aqui. Um arquivo citado que o git ignora é recusado no
`--strict`: nenhum commit o carrega, então o CI nunca o roda.

### O que um check prova

Um check pode declarar `"capabilities": ["db", "api"]`, as capabilities
cujo comportamento ele prova. O `doctrina close` só o roda quando a change
toca uma delas, ou uma capability cujo `Depends on` cita uma, e lista os
outros como **não são desta change**: uma change numa capability de IA
deixa de precisar do banco que a suíte E2E precisa (ADR 0040). Um check sem
`"capabilities"` roda em toda change, e um `doctrina verify` sozinho roda
todos; `--only <cap>[,<cap>]` faz à mão o recorte do close. Um nome sem
spec é recusado, porque um erro de digitação pularia o check para sempre.

### Expectativas de saída — fail-closed numa execução que não fez nada

Um exit code responde "o runner quebrou?", nunca "o runner rodou alguma
coisa?". Uma suíte cujo filtro não casou nenhum caso imprime `0 scenarios`
e sai 0, e todo gate chama isso de aprovação — um job verde que não testou
nada. Uma checagem com nome de rodada de testes (`test`, `unit-tests`, …)
ou que roda um runner conhecido (`npm test`, `node --test`, `pytest`,
`jest`, `vitest`, `mocha`, `go test`, `cargo test`) é lida em busca das
palavras do próprio runner para uma rodada vazia — `# tests 0`,
`0 passing`, `Ran 0 tests`, `collected 0 items` — e falha nelas. As
checagens rodam com o `doctrina` deste CLI primeiro no PATH, então uma
checagem que chama `doctrina validate` funciona num checkout ou via `npx`.
Adicione um bloco `expect` para tornar a saída da execução parte do
veredito:

```
{
  "name": "e2e",
  "run": "behave --tags @smoke",
  "expect": {
    "fail_if_output_matches": "0 scenarios",
    "require_output_matches": "\d+ scenarios? passed"
  }
}
```

O Doctrina não fornece padrão nenhum e não sabe nada sobre o que a saída
significa — o projeto declara a linha que prova que sua execução foi real,
então isso funciona para qualquer runner em qualquer linguagem. Uma
checagem com `expect` continua **transmitindo**: a saída é ecoada no
terminal conforme chega, enquanto uma cópia se acumula para o casamento —
ler a saída de uma checagem não custa mais poder acompanhá-la. Um padrão
`expect` que não é uma expressão regular válida falha em **tempo de
config** com saída 2, nunca em silêncio.

Uma guarda `expect` também é o que um critério de aceite `[orchestration]`
cita como prova — veja [`doctrina coverage`](#doctrina-coverage).

**Timeouts.** Uma checagem pode declarar `"timeout": <segundos>`. Uma
checagem ainda rodando depois disso é morta com toda a árvore de processos
(o grupo de processos; `taskkill /T` no Windows) e reportada como `HANG`,
com o conserto — fechar o servidor, socket ou timer que o teste deixa
aberto, ou subir o timeout se a checagem é só lenta —, e a próxima
checagem roda; um travamento reprova o gate como uma falha. Um timeout que
não é um número acima de 0 é recusado com saída 2 antes de qualquer
checagem rodar. O `verify --init` escreve `"timeout": 300` em toda checagem
que semeia: um teste que deixa um servidor aberto não segura mais o
`verify` e o `close` para sempre.

```
{ "name": "e2e", "run": "npm run e2e", "timeout": 600 }
```

| Flag | Função |
|------|--------|
| `--init` | Esqueletiza um `.doctrina/verify.json` inicial (recusa sobrescrever sem `--force`). |
| `--list` | Imprime as checagens configuradas sem executá-las. |
| `--clean` | Linta package.json por footguns de reprodutibilidade em vez de rodar as checagens. |
| `--strict` | Falha o gate quando uma checagem manual está pendente de sign-off. |
| `--reuse` | Pula as checagens quando a última execução toda verde cobriu um código byte a byte idêntico (veja abaixo). O `close` roda o verify assim. |
| `--affected` | Roda uma checagem que declara `paths` só quando o trabalho não commitado toca um deles (veja abaixo). |
| `--signoff "<nome>=<nota>"` | Registra o sign-off de hoje para uma checagem manual e sai. |
| `--force` | Com `--init`, sobrescreve uma config existente. |

**Uma execução verde não se repete sobre o mesmo código.** Toda execução
toda verde (toda checagem passou, nenhuma manual pendente) é lembrada contra
uma impressão digital do código de onde partiu: a working tree — arquivos
rastreados, não rastreados e editados, respeitando o `.gitignore` — menos o
`.doctrina/`, mais o `verify.json` e a versão do CLI. O `verify --reuse`, e
portanto o `close`, pula as checagens quando a impressão bate, e diz isso.
Assim a suíte que o agente roda à mão logo antes do `doctrina close` não
roda uma segunda vez, e um close em lote a roda uma vez em vez de uma por
id — entre os ids só o `.doctrina/` muda. O `.doctrina/` fica fora da
impressão de propósito: o apply e o archive do close o alteram, e a árvore
de artefatos é provada pelos passos do próprio close (coverage, trace,
index drift e validate), que sempre rodam. Qualquer outra diferença — um
byte de código, um arquivo novo, um `verify.json` editado — roda tudo. Um
`doctrina verify` simples sempre roda. O registro fica no diretório do git
(`doctrina-verify-green.json`), nunca na árvore; fora de um repositório git
nada é lembrado.

**O `--affected` é o laço interno; o close é a suíte inteira.** Uma
checagem pode declarar os `paths` que cobre — pathspecs do git relativos à
raiz do projeto, o mesmo campo em que o sign-off de uma checagem manual já
expira:

```json
{ "name": "test-api", "run": "npm test", "cwd": "packages/api", "paths": ["packages/api"] }
```

O `verify --affected` roda essa checagem só quando o trabalho não commitado
— edições contra o HEAD e arquivos não rastreados — toca um dos seus paths,
e imprime quais pulou. Uma checagem sem `paths` cobre tudo e sempre roda;
quando o git não consegue responder, a checagem roda. O `close` nunca passa
`--affected`, e uma execução `--affected` nunca é lembrada para o
`--reuse`: uma execução parcial não é algo em que um close possa se apoiar.

## `doctrina contract new <name>` / `list` / `check` / `pin`

É dono da superfície de integração/runtime que spec de capability
nenhuma possui: o mapa de portas, o contrato de ambiente e as
interfaces API/WS/eventos.

```
doctrina contract new system
doctrina contract check
```

`contract new` esqueletiza `.doctrina/contracts/<name>.md` (Ports,
Environment, **Wiring**, **Selectors**, **Budgets**, Interfaces,
References) e o indexa; ele recusa um contrato que já existe, a menos que
`--force` seja dado. `contract check` verifica a parte mecanicamente
checável.

**Estrutura:**

- **Colisão de portas** — dois serviços reivindicando a mesma porta é
  erro.
- **Drift de ambiente** — uma variável declarada no contrato mas ausente
  do `.env.example` é warning.
- **Specs referenciados** — todo `specs/<capability>` referenciado
  precisa existir (erro caso contrário).
- **Pins** — todo arquivo fixado em `## Pins` ainda tem o sha256 com que
  foi fixado: um que mudou é CT04 e um que sumiu é CT05, ambos erros. O
  `contract pin <name> <arquivo>...` os registra — um caminho relativo ao
  projeto, então a descrição de API de um repositório vizinho é
  `../api/openapi.yaml` — e fixar de novo substitui a linha depois que a
  nova versão foi revisada.

**Runtime** — a declaração cobrada da implementação. O Doctrina não
aprende nenhum sistema de CI, test runner ou linguagem: cada check abaixo
lê um glob, padrão ou origem que o *contrato* declara.

| Código | O que falha |
|--------|-------------|
| `RT01` | Uma variável declarada com origem `vars`/`secrets` que nenhum bloco `env:` do workflow nomeado exporta. O valor existe na CI e nunca chega ao processo — toda a classe "configurei o secret e nada aconteceu". |
| `RT02` | O workflow a lê de outra origem, ou sob outro nome, do que o contrato declara. Exportar sob outro nome é rotina — o npm lê sua credencial de `NODE_AUTH_TOKEN` seja qual for o nome do seu secret — então declare a origem na célula Origin como `<origem>:<fonte>` (ex.: `secrets:NPM_TOKEN`). O RT02 então fica em silêncio enquanto os dois concordam e avisa no instante em que um dos lados se mexe. Origem sem fonte declarada continua avisando em qualquer renomeação, que é o default correto. Divergência de **origem** segue sendo erro nos dois casos: essa nunca é intencional. |
| `RT03` | O consumidor lhe dá um default que só se aplica quando a variável está **ausente**. A CI injeta a *string* vazia, que está presente, então `getenv(NOME, default)` nunca devolve o default. É um lint textual, e o achado diz isso. |
| `RT04` | Um enum `Values` declarado que o `.env.example` viola (erro), ou que o consumidor nunca menciona (warning — um enum que nada valida). |
| `RT05` | Um seletor declarado que casa zero alvos. Uma execução despachada nele roda 0 casos e ainda sai 0. Nomeia o quase-acerto quando só o separador difere (`smoke-test` vs `smoke_test`). |

Um contrato sem linhas de Wiring ou Selectors é reportado como **não
checado**, não como aprovado: silêncio não é prova. A linha de resumo diz o
mesmo — ela conta quantos contratos ficaram sem checar, e a palavra
*consistent* só aparece quando houve algo a verificar. É o resumo que
sobrevive no log de CI, então ele responde pelo mesmo padrão da linha por
contrato.

O `--json` responde com um payload em vez de prosa capturada: `contracts`,
`checked`, `unchecked`, `declared_rows`, `findings` e um `verdict` de
`consistent` / `unchecked` / `failed`. Ramifique pelo `verdict` — o `ok` e o
`exit_code` são 0 para superfície não declarada por decisão de projeto, então
sozinhos não distinguem "verificado" de "nunca declarado".

Sai 1 em erros, 0 só com warnings.

## `doctrina index rebuild`

Regenera `.doctrina/index.json` a partir dos artefatos em disco.

```
doctrina index rebuild [--check] [--staged]
```

Os arquivos são a fonte de verdade; o index é artefato derivado.
O rebuild lê os headers das specs (`Status:`, `Version:`,
`Last updated:`), os headers dos ADRs, os proposals das changes,
os nomes das pastas do archive e o frontmatter das skills. Campos
sem fonte em disco — nome do projeto, `framework_version`,
metadata do product — são preservados do index existente.

Com `--check` o comando não escreve nada, imprime um resumo do
drift por categoria de artefato e sai 1 quando o index não bate
mais com a árvore. Conecte ao CI ao lado do `validate`.

**As skills, onde os agentes procuram skills.** Todo rebuild também exporta
o `.doctrina/skills/` como pastas `SKILL.md` — o formato que os agentes
agora compartilham — para `.agents/skills/<nome>/` (o Cursor e o Codex o
descobrem) e, com o adapter `claude` instalado, `.claude/skills/<nome>/`. O
`when:` da skill entra na `description` exportada, porque o agente decide
só pela descrição. Uma review de campo achou um catálogo de skills do
editor que nunca listava `.doctrina/skills/`, então uma skill que casava só
disparava quando o pedido citava o arquivo. O `.doctrina/skills/` continua
sendo a única fonte: cada export é marcado como gerado, um export cuja
skill sumiu é removido, e uma pasta que você mesmo pôs lá nunca é tocada.
Sob `--check` um export desatualizado é uma nota, não uma falha. O
`upgrade --write` e o `adapter add` também exportam.

`--check --staged` faz a mesma pergunta ao **commit** em vez de ao
disco: todo artefato que o index staged nomeia tem de estar no commit,
e todo artefato staged tem de estar no index. O index é derivado da
árvore inteira, então não consegue descrever um pedaço dela — stage
parte de `.doctrina/` e o index que vai junto nomeia pastas que o
commit não carrega, enquanto todo outro gate lê a árvore de trabalho,
onde essas pastas continuam lá. O hook de pre-commit instalado roda
isso. Não escreve nada (sem `--check` é erro de invocação) e sai 0
quando nada relevante está staged, ou fora de um repositório git.

## `doctrina index merge <base> <ours> <theirs>`

O driver de merge que o git roda para o `.doctrina/index.json`, depois que o
`doctrina hooks install` o configurou. Não é um comando para digitar.

```
# .git/config, escrito pelo `doctrina hooks install`
[merge "doctrina-index"]
    driver = node "/caminho/para/doctrina-cli/src/index.js" index merge %O %A %B
```

O índice é fundido como o que ele é — listas de artefatos. Uma entrada que
uma branch adicionou é adicionada, uma que uma branch removeu é removida, e
onde as duas mudaram o mesmo campo vence o valor mais novo: a versão maior,
a data mais recente, o `framework_version` mais novo. O resultado é escrito
sobre `<ours>` com saída `0`, que é como um driver diz ao git que não há o
que resolver. Um lado que não é JSON sai com `1` e fica para o git relatar.
O que o driver não tem como saber — um header editado nas duas branches — a
árvore ainda decide: o `doctrina index rebuild` deriva o índice dos
arquivos, e o hook de commit o roda.

## `doctrina next`

Imprime as próximas ações recomendadas do workflow, em ordem de
prioridade.

**Na raiz de um workspace** ele lista as próximas ações do workspace —
religar um repositório sumido, absorver um pendente, rotear uma entrega,
abrir a change dela em cada repositório, entregar o próximo cartão, fechar
uma change com as tarefas marcadas, completar o registro da entrega com o
comando que o completa (`delivery tick` para as afirmações da Release),
fechar a entrega ou abrir uma — e nunca indica `init` ali, que criaria um
projeto dentro do workspace. Ele imprime as dez primeiras, na ordem que mais
desbloqueia, e conta o resto; o `--json` traz todas.

```
doctrina next [--json] [--run]
```

Inspeciona a árvore e reporta: declarações de runtime que não valem mais
(primeiro — uma fiação quebrada é o motivo de a última execução ter
mentido), o drift do index (em seguida: é um erro do `validate` que
bloqueia o close, um comando executável o resolve, e tudo abaixo lê o
index), changes abertas (proposal faltando, tasks desmarcadas, deltas
prontos para aplicar, aplicadas-mas-não-arquivadas), ADRs ainda em
status `proposed`, ADRs aceitos sem nada que os comprove ainda
(sugerindo `decision land`), um nudge único de captura de skill quando
nenhuma existe e uma change arquivada tem cara de fix (ADR 0011).

Para uma change aplicada e não arquivada, ele diz o que aquele close vai
recusar antes de você rodá-lo: as caixas desmarcadas que o arquivamento
exige e os critérios que a change escreve sem prova, nos quais o passo de
coverage para, com o arquivo da spec a editar. Enquanto restar algum,
aquele close não é `runnable`, e o `next --run` não o executa contra o
mesmo muro.

Num projeto que ainda não declara capability nenhuma, ele nomeia a porta de
bootstrap — `doctrina intake` para começar do zero, `doctrina work
--from-diff` para retroalimentar a partir de código existente — porque é o
momento em que um agente novo mais precisa dela e o momento em que nada mais
tem o que dizer.

Ele também recomenda sobre os sinais de **gate** que o `doctrina doctor`
reporta — critérios de aceitação sem cobertura ou citando evidência ausente
em disco, intenção de produto que nenhuma spec realiza, gate de build não
declarado, uma spec `active` cujo `Implementation:` ainda é um `planned`
pelado — a partir da mesma coleção que as vistas read-only renderizam, então
uma recomendação nunca contradiz a linha de onde veio. Esses sinais medem
capabilities, então ficam calados enquanto não existe nenhuma: um projeto
recém-inicializado é apontado para o `intake`, não convidado a escrever
critérios para capabilities que ainda não nomeou. Quando nada está aberto e
todo gate está satisfeito, diz isso e aponta para `intake` / `work`.

Read-only sem `--run`, e nesse caso sempre sai 0. Pensado para agentes e
humanos retomarem o trabalho sem reler a árvore inteira.

### Ações são registros, não prosa

`--json` emite `{ actions }`, onde cada ação é:

```json
{
  "id": "change-archive-pending",
  "command": "close",
  "args": ["0031-fix-parser"],
  "why": "applied but not archived",
  "gate": "archive",
  "severity": "blocking",
  "runnable": true,
  "text": "doctrina close 0031-fix-parser — applied but not archived"
}
```

Decida pelos campos `command` e `args` — o consumidor reemite a operação
sem interpretar inglês. `text` é a mesma linha que o terminal imprime,
construída a partir desses campos, então a frase e o registro não podem
divergir. `id` nomeia o TIPO da ação, não a instância, então é estável
para casar.

> **Mudança de payload.** Antes disso, `actions` era um array de strings.
> Um consumidor que apenas as imprimia continua funcionando via
> `actions[i].text`; um que concatenava o array precisa ser atualizado.

### `--run`

Executa a primeira ação **runnable** em processo e para — uma ação, não
a fila, porque a lista é recalculada a partir da árvore depois de cada
mudança nela. Sai com o código do próprio comando executado.

Uma ação é runnable somente quando executá-la sem supervisão é seguro E
é tudo o que a ação pede. Qualquer coisa que exija uma pessoa para
*decidir* nunca é runnable, por mais mecânica que seja a edição:

| Ação | Runnable | Por quê |
|---|---|---|
| `index rebuild`, `triage`, `intake`, `analyze` | sim | mecânica e idempotente |
| `change apply`, `change archive` | sim | têm gate próprio |
| aceitar uma ADR | **não** | isso é a decisão, não uma edição de cabeçalho |
| completar uma task | **não** | marcar a caixa não é fazer o trabalho |
| escrever uma proposal, capturar uma skill | **não** | autoria |

Sem nada runnable, `--run` nomeia a ação que precisa de uma pessoa e sai
0 — recusar não é falha. Use `doctrina close` quando quiser uma sequência
inteira executada para você.

## `doctrina status`

Painel de saúde do projeto em um olhar (ADR 0012).

**Na raiz de um workspace** ele mostra o workspace num relance — projetos
prontos, pendentes e sumidos, changes abertas, entregas abertas e
fechadas, ferramentas — e a primeira próxima ação; o `--json` traz os
mesmos campos.

```
doctrina status
```

Imprime os sinais de gate (drift do index, carimbo do framework, % de
coverage, anchors de trace, se o verify está configurado) e as contagens de
artefatos (specs por estado de implementação, changes abertas, decisões,
skills). Read-only; sempre sai 0. É um resumo rápido, não o gate
autoritativo — `doctrina validate` / `verify` são. Comando natural de início
de sessão para o agente (`doctrina prime` é o primer de sessão mais rico).

| Flag | Função |
|------|--------|
| `--view <nome>` | Renderiza outra forma do mesmo snapshot: `dashboard` (padrão), `prime`, `handoff`, `report` (o digest do período, incluindo a mistura de lanes — changes arquivadas contadas pela lane registrada na proposal, "unknown" só para a que não registrou nenhuma), `rules` (as regras vigentes) ou `agent-changelog` (um rascunho do bloco "What changed" do AGENTS.md). |
| `--since <dias>` | Com `--view report`: a janela (padrão 7). Com `--view agent-changelog`: a janela (padrão: desde a última tag). |
| `--json` | Emite o snapshot como JSON (forma estável para agentes e CI). O envelope não muda com `--view` — é um contrato de máquina. |

**Um coletor, quatro vistas.** `status`, `prime`, `handoff` e o digest do
período são quatro formas de *uma* coleta da árvore
(`packages/doctrina-cli/src/lib/snapshot.js`), renderizadas por funções
puras em `lib/views.js`. Antes disso eram quatro comandos que percorriam a
árvore cada um por si e importavam coletores de dentro dos módulos uns dos
outros — que é justamente como quatro superfícies acabam podendo reportar
números diferentes para o mesmo repositório. `prime` e `handoff` continuam
sendo comandos próprios (são o que o AGENTS.md manda o agente rodar) e
renderizam exatamente os mesmos bytes que `status --view <nome>`, como o
`report` obsoleto faz para `--view report`;
um teste garante essa identidade byte a byte, e outro proíbe para sempre
que um módulo de comando importe um binding de um módulo de comando irmão.

## `doctrina close <id...>`

Roda toda a sequência de fechamento de uma change em uma passada (ADR 0012).

```
doctrina close 0001-add-login
doctrina close 0001-add-login --force
doctrina close 0099-nao-existe        # saída 2 antes de qualquer passo: referência que não resolve
doctrina close ../../outro-lugar      # saída 2: uma change é um nome de pasta, nunca um caminho
doctrina close 0001-add-login 0002-rate-limit 0003-audit
```

Dirige structure → **checkpoint de ADR** (advisory: os ADRs aceitos cujo
texto cita as capabilities tocadas, com os comandos de amendment — o
passo "registre um ADR" do playbook era ignorável em silêncio) →
**review** (consultivo) → `change apply` → **runtime** → implementation
(consultivo) → verify → `coverage --strict` → trace → **docs** →
`change archive` → **index drift** → validate → **skills** (advisory, uma vez
por execução: uma change fix-shaped recém-fechada é nomeada com o seu
comando `skill new` enquanto a lição está fresca; toda candidata mais antiga
vira uma linha de contagem apontando para o `skill suggest` — a listagem
inteira depois de cada close era a mesma lista, close após close), parando na primeira falha com o comando exato para reexecutar.
O gate de coverage é **escopado às capabilities que os deltas da change
tocam** (`--only` por baixo), então uma spec deliberadamente adiada em
outro canto da árvore não bloqueia um close que nunca a tocou; uma change
sem deltas gateia na árvore inteira. O verify roda com `--reuse`, então uma execução verde sobre código idêntico —
a que o agente acabou de rodar, ou a do id anterior de um lote — não se
repete; ele é pulado (com aviso) quando
não há `verify.json`; o trace e os dois advisories nunca bloqueiam. É um
driver sobre os comandos existentes — adiciona uma checagem própria, o
gate de docs — então o agente faz uma chamada em vez de nove.

**As outras changes abertas, ditas onde alguém está olhando.** Depois da
sequência — qualquer que seja o resultado — o close lista as OUTRAS changes
abertas: uma que parece terminada (aplicada, ou com toda tarefa marcada) e
nunca foi fechada ganha uma linha com o seu `doctrina close <id>`, uma
aberta há 7 dias ou mais ganha uma linha com a idade, e o resto vira uma
contagem. Uma review de campo da 0.17 achou uma change publicada e deixada
aberta sem que nenhum close seguinte a mencionasse. O `prime` mostra a mesma
idade, e o `next` aponta uma change aplicada para `doctrina close <id>` —
nunca para `change archive`, o único caminho que passa por fora do verify,
do coverage e do gate de docs. Um passo depois do archive (validate, drift do
índice) que para o close nomeia o caminho arquivado e esse passo para rodar
de novo, não um segundo close: a change já não está aberta.

**A frase para o humano.** O `work` termina com `Tell the human: opened
change <id> — "<title>" (.doctrina/changes/<id>/)` e o `close` com `Tell
the human: change <id> is closed — archived at
.doctrina/changes/archive/<data>-<id>/`; o agente as repete. O `prime`
lista as changes fechadas nos últimos 7 dias com o caminho no arquivo, e o
pulse por prompt nomeia a última. Uma review de campo achou a change vivendo
só no terminal, e depois arquivada fora de toda leitura padrão: quem pediu o
trabalho depois pediu "o doctrina work" de duas changes já fechadas.

**A linha final afirma só o que rodou.** Cada palavra mapeia para um passo
— `verify` → verified, `archive` → archived, `validate` → validated — e um
passo pulado perde sua palavra e é nomeado no lugar. A linha era uma string
fixa, então um close cujo passo 7 acabara de imprimir `skip   no
`.doctrina/verify.json`` ainda reportava a change como *verified*: a única
frase que um humano lê antes de aprovar, afirmando um gate que não rodou.
Pela mesma razão, um passo sem o que checar diz isso em vez de reportar
conformidade — «every touched spec's Implementation header matches» sobre
zero specs é vacuamente verdadeiro — e um passo que checou diz quanto.

Dentro de um close, o `validate` final imprime os avisos das specs que a
change toca e uma linha contando os demais — herdados, não desta change; o
`doctrina validate` sozinho continua listando todos (change 0388).

*verified* nomeia o passo verify, nunca uma prova (change 0375): a linha
também diz quantos critérios a change escreve estão provados — `0 of 3
criteria this change writes are proven; 3 deferred` numa spec que declara a
lacuna — e a caixa que o close marca depois do coverage diz `coverage passed
with 0 of 3 criteria proven` em vez de `coverage passed`.

**O gate de runtime.** Os checks RT01-RT05 que o `doctrina contract
check` renderiza, rodando aqui como um passo: uma variável que o contrato
declara sob `vars`/`secrets` e que o workflow nomeado não exporta, um
default do consumidor que um valor vazio do CI nunca dispara, um enum
declarado que ninguém valida, um seletor que casa com zero alvos e mesmo
assim sai 0. Roda depois do `apply`, porque os deltas recém-mesclados são
justamente o que pode ter movido a superfície que o contrato descreve. A
severidade decide o nível: um **erro bloqueia** o close (reexecute com
`doctrina contract check`), um **aviso é reportado** e o close segue. Um
projeto sem contratos imprime uma linha e passa; contratos que não
declaram linhas de `Wiring`/`Selectors` são reportados como
**UNCHECKED**, nunca como aprovados — silêncio é ausência de declaração,
não prova de que o wiring vale. Nenhum check é duplicado: `close`,
`contract check`, `validate --runtime`, `triage` e `doctor` renderizam os
mesmos findings a partir da mesma fonte.

**O gate de docs.** Uma change que altera uma superfície documentada —
um comando, uma flag, um código de saída — só fecha quando a
documentação anda junto. Uma fase de docs agendada *depois* do trabalho
nunca acontece, então a exigência mora dentro do close. A detecção é
determinística dos dois lados: os sinais de superfície são lidos do
proposal e dos deltas da própria change (com o boilerplate do esqueleto
subtraído, para que as referências a comandos do próprio template não
sejam confundidas com intenção do autor), e se as docs andaram é lido do
git — a árvore de trabalho mais os commits deste branch contra o branch
padrão.

Os nomes de comando do próprio Doctrina (`doctrina verify`, `doctrina
close`, …) são superfície só no repositório do próprio Doctrina (ADR 0036).
Num projeto que usa o Doctrina eles nomeiam uma ferramenta, então ali não
sinalizam nada; a superfície desse projeto é o que os contratos dele
declaram — portas, ambiente, wiring, seletores, interfaces. Quando o gate
recusa, ele nomeia o arquivo e a linha de cada comando que leu.

**Citar um comando não é mexer nele.** Duas exclusões mantêm o gate longe
da forma natural de escrever uma proposta. Uma change na lane **chore** não
produz sinal de superfície nenhum: a lane é a declaração registrada do
autor de que nada de comportamento muda e nenhuma spec anda, e o `analyze`
já a lê assim. E a seção `## Verification` da proposta é pulada, porque ela
responde «como você vai saber que isso entrou» — os comandos que ela nomeia
são os que você vai RODAR, que é a razão de a checklist do template já ser
subtraída. Sem isso, uma change que só reorganizava cabeçalhos foi recusada
pelos dois comandos que a própria proposta citava para descrever o achado, e
teve de fechar com `--force`.

Essas duas cobrem os casos comuns, não o geral. Uma proposta explica, e
explicar nomeia coisas: «o `coverage` não sabe que este teste existe»
descreve um efeito, e uma linha de `## Scope boundaries` dizendo «não toca
`verify`» descreve uma *ausência* — e as duas se leem, para o gate,
exatamente como uma change que altera o comando. Três closes numa mesma
sessão foram forçados por isso, e um gate que se força com frequência
deixa de ser gate: o ledger enche de gaps que nunca foram gaps, e um gap
de verdade para de saltar aos olhos.

Nenhuma extração mais esperta resolve, porque a diferença é semântica e o
ADR 0005 mantém semântica fora de um gate determinístico. Então quem
escreve declara, no registro, na gramática que a árvore já usa para o
`Realizes:`:

```
- **Documented surface:** n/a — nomeia dois comandos para explicar um efeito; não altera nenhum
```

`none` se lê igual a `n/a`. Um `n/a` **pelado** não silencia nada: a razão
é obrigatória, exatamente como em `Realizes: n/a — <porquê>` e como no
adiamento que o `coverage` honra. Nem silencia uma declaração dentro de
**comentário HTML** — anotação não é coisa que alguém escreveu, que é a
mesma regra que o gate aplica a tudo o mais que lê, e é o que permite ao
template de proposta carregar um exemplo comentado do cabeçalho sem se
desarmar. O cabeçalho é uma declaração na proposta, visível no diff e no
`review` — não um interruptor que desliga o gate.

A recusa nomeia os dois remédios, para que nenhum precise ser lembrado:

<!-- illustrative -->

```
error: this change alters a documented surface but no docs/ or README change accompanies it:
  - commands: coverage
hint: document it in docs/en/, docs/pt/ — whichever this change belongs in.
      if the names above are only MENTIONED, say so on the record: add
      `- **Documented surface:** n/a — <why>` to the proposal.
      or pass --force to close anyway (records the gap).
```

Num projeto que ainda não documenta em lugar nenhum — sem README, sem
`docs/` — a dica nomeia o arquivo a criar (`README.md`, com uma seção como
`## Configuration` para uma variável de ambiente), a linha de cartão onde
incluí-lo e a declaração `n/a — <why>` para uma superfície que só o código
lê (change 0385).

**O que conta como superfície é você quem declara.** O gate lê os nomes que
os seus `.doctrina/contracts/` afirmam — as tabelas Ports, Environment,
Wiring e Selectors e a seção `Interfaces` — então um comando, um endpoint,
uma variável de ambiente ou uma chave de configuração que o *seu* projeto
publica é superfície, do mesmo jeito que o ADR 0023 torna o runtime
declarado em vez de inferido. A superfície que uma change está
*acrescentando* ainda não está no contrato, então essa é reconhecida por
forma: uma rota, um método HTTP diante de uma rota, um identificador de
variável de ambiente, uma `--flag`, um código de saída. Um nome em
MAIUSCULAS_SNAKE só conta como variável quando algo o marca como tal — lido
como o código lê uma (`process.env.X`, `$X`, `X=`, `getenv("X")`), numa
linha que fala de ambiente, com um sufixo de configuração (`_URL`,
`_TOKEN`, `_PORT`…) ou no `.env.example` do projeto —, então um código de
erro ou uma constante que a change cita não é superfície. Um projeto sem
contrato recai no catálogo de comandos do próprio Doctrina e se comporta
exatamente como antes. Fora de um repositório git o gate não tem como ver o que mudou e
fica em silêncio em vez de acusar. Quando recusa, a dica nomeia os lugares
de documentação que o *seu* projeto tem — os subdiretórios de `docs/`, os
READMEs que ele traz, ou simplesmente "um README" quando ele ainda não
documenta em lugar nenhum — nunca um caminho ou um procedimento que só
existe no repositório do próprio Doctrina. O `--force` fecha mesmo assim e
registra o gap no ledger, exatamente como o `change archive --force`.

Vários ids fecham em sequência, cada um independente; o código de saída
é o pior resultado por id. Pré-visualize o que o close recusaria com
`doctrina change check <id>`.

| Flag | Função |
|------|--------|
| `--force` | Repassa ao `change archive` (arquiva mesmo com verificação incompleta) e fecha por cima de uma tarefa que falha, de uma escrita fora de um escopo que bloqueia e de um gate de docs reprovado — cada um registrado no ledger e no dossiê. |
| `--reason "<por quê>"` | Com `--force`, num terminal interativo: passa por uma decisão de pessoa e registra a exceção. |

**O que o `--force` não dispensa** (ADR 0046, mudança 0394). Quatro pontos são
decisão de uma pessoa, não uma verificação: a aprovação de um plano `Risk:
high`, a revisão adversária dele, um achado cuja reprodução falha e uma tarefa
parada depois de falhas seguidas. `close`, `change archive` e `change apply`
(para a aprovação) recusam com ou sem `--force`. O caminho é o comando que
registra a decisão — `doctrina change approve`, a revisão, `doctrina change
unblock` — ou uma exceção: `--force --reason "<por quê>"`, digitado num terminal
interativo. A exceção fica no `receipts.json` da mudança, vale só para o plano
em que foi dada, e aparece no ledger e no dossiê, que diz *no valid approval*
quando não houve aprovação. O hook do agente nega o `--force --reason` do
próprio agente e pergunta antes de ele escrever o `receipts.json`. Arquivar à
mão também é recusado enquanto as reproduções da revisão não rodaram; o
`doctrina close` as roda.


**O dossiê** (change 0369). Um close que arquiva grava `dossier.md` e
`dossier.json` ao lado da change arquivada, reunidos a partir do que a
change já registrou: as requirements que ela mudou, cada critério provado
com o seu teste, como cada tarefa foi provada (o comando e as execuções,
uma declaração, ou a palavra de alguém), o escopo e cada exceção com o
motivo, a aprovação de um plano de risco alto, as paradas desbloqueadas e
por quê, e o custo — ou "não medido". O Markdown é para o pull request, o
JSON para uma auditoria; o `doctrina delivery status` nomeia o dossiê de
cada change arquivada.

## `doctrina why <capability>`

Explica a proveniência nas duas direções (ADR 0012).

```
doctrina why event-sourcing
doctrina why SC1
```

Direto (nome de capability): monta, em uma leitura, a intenção de produto
que ela `Realizes:` (os anchors `[SC1]` com o texto do product.md), o
propósito e status da capability, os critérios de aceite que a comprovam
(com evidência citada, lida através de linhas de continuação), os ADRs
aceitos que a nomeiam, e uma seção History listando os changes arquivados
que a construíram (do ledger do index).

Reverso (um anchor como `SC1`): o texto do anchor no product.md, as
capabilities que o realizam — cada uma com status, estado de implementação
e razão de prova — e os changes arquivados por trás delas. Responde "quem
entrega esta promessa?".

Read-only nas duas direções.

## `doctrina watch`

Mantém o projeto sincronizado e o agente orientado continuamente (ADR 0012).

```
doctrina watch
doctrina watch --once
```

Observa a árvore `.doctrina/` e, a cada mudança, roda `validate --fix` (cura
drift, migra o carimbo) e reimprime o `doctrina next`. Com debounce; ignora o
`index.json` que o próprio fix reescreve. Roda até ser interrompido (Ctrl-C);
`--once` roda uma única passada e sai (a forma scriptável/testável).

## `doctrina metrics`

Deriva métricas de adoção do **histórico git local**. Zero
chamadas de rede; nada sai do repositório. Na raiz de um workspace ele
conta as entregas, aponta o `delivery list` para o lead time delas e
imprime a linha de `metrics` de cada repositório.

**Estados de primeira execução.** Um repositório sem commits, ou um
diretório que não é repositório, é um estado válido e não uma falha: o
`metrics` reporta "nada a medir ainda" e sai com `0`. O mesmo vale para
`status --view report`, `review` e `skill suggest`. Só a ausência do git na máquina é
erro de ambiente (saída `4`). O `context --diff` ainda falha quando não
consegue calcular o diff, mas nomeia a condição em vez de vazar plumbing
do git.

```
doctrina metrics [--since <dias|data>] [--save]
```

**Aderência ao fluxo.** Ao lado dos proxies de retrabalho, o `metrics`
reporta a parcela de **commits de código que carregaram uma change** —
tocaram `.doctrina/changes/` ou nomearam uma no assunto ("Change 0212", um
id como `0212-x`); commits que só tocam `.doctrina/`, configuração de agente
ou prosa não são código. É o número que diz se um agente segue o ciclo sem
que peçam, o que uma review de campo achou que ele não fazia. O `--save` o
guarda no snapshot e o `--trend` o acompanha. Com o log de uso ligado, o
`metrics --commands` acrescenta as execuções de `context`, `close` e `prime`
por `work`.

| Flag | Default | Função |
|------|---------|--------|
| `--since <n\|data>` | `90` | Janela: contagem de dias, data de calendário (`2026-01-01`) ou `"<n> <unit>s ago"` (`"3 months ago"`). Qualquer outra coisa sai com `2`: o git lê qualquer texto como data (`abc` vira agora), então um erro de digitação mediria a janela errada. |
| `--save` | off | Escreve `.doctrina/metrics/YYYY-MM-DD.json` e imprime os deltas contra o snapshot anterior mais recente. |

Reporta contagem de commits, reverts e taxa, share de `fix`
(Conventional Commits), arquivos com maior churn e a taxa de
re-edição em 21 dias — a fração de commits que tocam um arquivo
editado nos 21 dias anteriores. A taxa de re-edição é um *proxy*
de retrabalho: trabalho iterativo também conta, então compare
tendências entre snapshots, não valores absolutos.

É a metade de tooling do protocolo A/B empírico em
[validation.md](validation.md): snapshot antes de adotar o
Doctrina, snapshot mensal depois, compare.


**Custo por critério provado** (change 0364, ADR 0044). O `doctrina
metrics --cost` mostra tokens por change, por tarefa aceita na primeira
execução (pelos recibos) e por critério *provado* — os que os deltas da
change escrevem ou citam como `[verified]` — agrupados por trilha. Duas
fontes locais o alimentam: os eventos de resultado do agente que o
console recebe, guardados quando o `.doctrina/config.json` define
`"cost": "record"`, e um registro de sessão do agente que você nomeia com
`--session <arquivo>` (as transcrições JSONL do Claude Code), cujos
turnos são atribuídos à change que o último comando `doctrina` nomeou; o
`--record` guarda os totais desse arquivo (registrar de novo os
substitui). O registro é o `doctrina-cost.jsonl` no diretório do git:
contagens de tokens, o modelo e o id da change, nunca um pedido ou uma
resposta. Uma change sem dado aparece como "não medida", nunca zero; nada
sai da máquina.

```
doctrina metrics --cost
doctrina metrics --cost --session ~/.claude/projects/<projeto>/<sessao>.jsonl --record
```


**Falha recorrente vira trava** (change 0367). Cada `Verify` de tarefa que
falha e cada close que para é registrado no diretório do git sob uma
assinatura — o texto sem ids de change, caminhos, números e valores entre
aspas. O `doctrina metrics --failures` os agrupa; um que parou duas changes
ou mais é *recorrente*, e o `doctrina next` o nomeia com a correção mais
forte que cabe, nesta ordem: um teste que falha nele, um check do
`verify`, uma regra de padrão proibido no `.doctrina/rules.json`, uma
skill. Uma pessoa o encerra com registro — `--resolve <chave> --by
test:<caminho>|check:<nome>|rule:<id>|skill:<nome>`, ou `--skip "<por
quê>"` — no `.doctrina/recurring.json`, que é versionado, então cada um é
resolvido uma vez para o time inteiro. Um teste não depende de o modelo
prestar atenção; uma memória de lições dependeria (o ADR 0003 continua
adiando uma).

```
doctrina metrics --failures
doctrina metrics --failures --resolve f2 --by test:test/cart-undefined.test.js
```

## `doctrina context [<capability>]`

Imprime o pacote de contexto exato para uma tarefa, na ordem de
leitura documentada.

**Na raiz de um workspace**, onde não existe uma árvore de specs única,
ele ranqueia os projetos registrados contra o `--for` e imprime, para cada
um, o comando que lê o pacote dele dentro do repositório.

```
doctrina context billing --for "expirar o token da sessão" --concat
doctrina context billing --concat
doctrina context billing --full --concat
```

**Enxuto por padrão.** O `AGENTS.md` não é repetido — todo agente a que o
pacote se destina já o carrega. Um ADR aceito é um **resumo**: o título e
a abertura da Decision, com `doctrina show NNNN` para o resto. Com
`--for "<tarefa>"` a spec da tarefa, e as specs de que ela depende, são
**recortadas**: os headers, o Purpose e os requisitos e critérios que a
tarefa mais casa, cada lacuna nomeada no lugar (`… 3 not matching the
task`) e um rodapé dizendo quantos ficaram. A change em foco, e cada uma
estacionada, são lidas sem os comentários HTML — as instruções de autoria que todo template de
proposal, tasks e delta carrega — e um delta ADDED dela, que é uma spec
nova inteira, é recortado como uma. `--full` devolve todo texto inteiro. Uma review de campo achou agentes pulando o `context` pelo
`prime`; medido aqui, `context gates --concat` custava ~40k tokens e o
`--for` não cortava nada abaixo do orçamento. O pacote da mesma tarefa
agora fica em ~5k.

O pacote é: (`AGENTS.md` com `--full`) → `.doctrina/product.md` → a spec da
capability (quando dada — caso contrário, toda spec ativa, para que a
verdade corrente nunca falte) → changes abertas → ADRs com status
`accepted` — cada um com sua contagem de linhas, mais o total.
Skills são listadas à parte como nome + description apenas: são
on-demand por design, o corpo carrega só quando a tarefa casa. O
archive de changes e ADRs não-aceitos ficam de fora.

Cada arquivo carrega uma estimativa de tokens (chars/4, com a quebra de
linha contada como um caractere em qualquer sistema), e o pack é
**montado para caber num orçamento de tokens** em vez de apenas ser
medido contra um (ADR 0022). O orçamento resolve como `--budget` >
`config.context_budget` no `index.json` > `15000`.

Acima do orçamento, artefatos degradam antes de qualquer um ser
descartado, do menos relevante primeiro: um ADR aceito para título
+ sua decisão em uma frase, a spec de uma capability não nomeada
para título + propósito. Toda degradação e omissão é nomeada no
relatório. O core — regras raiz, verdade de produto, a spec da
capability nomeada, changes abertas — nunca é degradado nem
descartado; quando só ele já estoura o orçamento, o comando diz
isso e sai com 1.

Nomear uma capability também exclui os ADRs cujo escopo a deixa de
fora. Um ADR sem header `- **Scope:**` é global e aparece em todo
pack; veja [`doctrina decision scope`](#doctrina-decision-scope-number).

| Flag | Função |
|------|--------|
| `--for "<tarefa>"` | Ranqueia o pack por relevância a uma descrição de tarefa, para que o que sobrevive ao orçamento seja o que a tarefa é. O ranqueamento é cobertura de termos e depois densidade, nunca tamanho do documento. Ele lê o **léxico compartilhado** (`packages/doctrina-cli/src/lib/lexicon.js`), o mesmo com que o `doctrina work` ranqueia um prompt — os dois não têm como discordar sobre qual capability uma tarefa é, o que importa porque o playbook do work manda o agente rodar um logo depois do outro. O léxico dobra acentos (um prompt em português casa com uma spec em ASCII) e descarta os verbos que todo prompt carrega — "add", "new", "criar", "implementar" — junto com a gramática, já que nenhum deles diz *qual* capability. |
| `--concat` | Imprime o conteúdo dos arquivos com separadores em vez da lista — pronto para entregar a um agente. O veredito de budget vai para stderr, mantendo o stdout puro. Artefatos degradados saem como título + resumo + um ponteiro para o texto completo. |
| `--budget <n>` | Teto de tokens desta chamada, sobrepondo o `config.context_budget` do projeto. |
| `--diff <ref>` | Restringe os artefatos estáveis (AGENTS.md, product.md, specs, ADRs) aos alterados desde o ref do git; changes abertas entram sempre. A leitura de retomada de sessão. |

Sem capability e sem `--for` não há sobre o que recuperar, então o
pack degrada para um índice de orientação: cada capability por
título e propósito, cada decisão por título e resumo. Nomear uma
capability é como você pede a verdade dela por inteiro.

Uma capability que a árvore não conhece — sem spec no disco e sem
change aberta preparando um delta para ela — é um erro de digitação,
não um pack: o comando a nomeia, sugere o vizinho mais próximo e sai
2, em vez de imprimir um pack global sob um título com escopo. Uma
capability que uma change aberta está preparando conta como
conhecida, porque escrever essa spec é exatamente quando a leitura é
necessária.

É a seção de ordem de leitura do AGENTS.md virada em tooling:
seleção em vez de despejo. Read-only; sai 0, 1 quando só o core do
pack não cabe no orçamento, ou 2 quando a capability nomeada não
existe.


**O orçamento que reprova** (change 0362). O `doctrina context --check`
mede quatro cenários — o que uma sessão abre (`prime --hook claude`), os
arquivos que o agente carrega a cada turno (`AGENTS.md`, `CLAUDE.md`), o
maior cartão de tarefa de uma change aberta e o maior pacote de uma
capability — cada um contra o `"context_limits"` do
`.doctrina/config.json`, e sai com `1` acima de um. O `--write` define um
limite que falta no tamanho medido + 10% e abaixa um que o uso deixou
para trás; nunca sobe um, nem abaixa um que uma pessoa subiu. O `--raise
<cenário>=<n> --reason "<por quê>"` é o único caminho para cima, com o
motivo guardado ao lado do limite. Este repositório o roda no `verify`
como a checagem `context-budget`.

```
doctrina context --check
doctrina context --check --write
doctrina context --check --raise pack=48000 --reason "a spec receipts entrou no pacote de gates"
```

## `doctrina search <termo> [...]`

Busca case-insensitive na árvore de artefatos, agrupada por
categoria.

```
doctrina search saml login
doctrina search quota --archive
```

Todo termo deve casar na mesma linha (AND). Categorias: specs,
decisions, changes, skills, product, AGENTS.md. O archive de
changes fica de fora a menos que `--archive` seja passado. Read-only
— responde "onde X foi decidido?" sem conhecer o layout da árvore.
Não achar é uma resposta, não uma recusa: o comando diz isso e sai 0,
como toda vista.

## `doctrina prime`

O primer de sessão: a leitura de ~40 linhas que orienta um agente no
início de uma sessão.

```
doctrina prime
```

Imprime, numa leitura só: o resumo dos gates (estado do index,
coverage %, âncoras do trace, checks do verify), as contagens de
artefatos, as regras vigentes (títulos dos ADRs aceitos + contagem de
non-goals), cada change aberta com seu progresso de tasks, e as
próximas ações. Fica entre o `status` (só números) e o
`context --concat` (tudo): o bastante para agir, barato o bastante
para rodar toda sessão. Read-only; sempre sai 0.

| Flag | Função |
|------|--------|
| (padrão) | Termina com a leitura do trabalho em mãos, como comando a copiar: `Read for <id>: doctrina context <cap> --for "<título>" --concat` para a primeira change aberta com delta — o pacote recortado, não um "read deeper" genérico. |
| `--pulse` | Uma linha factual para um hook de agente por prompt: a(s) change(s) aberta(s) com seus ids, ou que um pedido que muda comportamento é aberto como change com `doctrina work`. Lê só as changes abertas, então é barato o bastante para rodar antes de cada prompt. |
| `--hook claude\|cursor` | O primer mais o pulse, no formato que o hook de início de sessão do agente lê: texto puro para o Claude Code, `{"additional_context": …}` para o Cursor; cortado em 9.000 caracteres (o Claude guarda 10.000). Instalado por `doctrina adapter add claude\|cursor`. |
| `--rules` | Imprime as regras vigentes por INTEIRO em vez do primer: cada ADR aceito e cada non-goal declarado. O análogo do `constitution.md` do Spec Kit, derivado em vez de escrito: para mudar um princípio, substitua a ADR; para mudar um non-goal, edite o `product.md`. (Até a 0.17.0 isto também era um comando próprio, já removido.) |

**Dentro do Cursor.** O Cursor também roda os hooks que o
`.claude/settings.json` declara (a importação de terceiros, ligada por
padrão) e define `CURSOR_VERSION` e `CURSOR_PROJECT_DIR` para todo hook.
Com os dois definidos, os hooks do adaptador Claude respondem nos termos do
Cursor: `--hook claude` não imprime nada onde o `.cursor/hooks.json` da pasta
já faz o primer da sessão, e o JSON `additional_context` onde não faz; o
`--pulse` responde ao `beforeSubmitPrompt` com `{"continue": true}`; e o
`workspace guard` no formato Claude, sem opinião, responde o allow que o
Cursor traduz em vez de nada, já que o `preToolUse` bloqueia uma resposta
que não é JSON.

O primer tem tamanho fixo de propósito — ele é lido no início de toda
sessão — então o texto completo dos non-goals mora atrás de `--rules`,
não dentro do primer. Um non-goal pode ser um bullet ou um parágrafo,
uma linha em branco separa um do outro, e o comentário de instrução do
template nunca é lido como non-goal declarado.


**Precedência** (change 0365, ADR 0045). O `prime --rules` também imprime
a ordem que decide um conflito entre regras, da mais alta para a mais
baixa: proteção de dados e segredos, decisões aceitas, as specs das
capabilities, o escopo da change, skills, a preferência do próprio
agente. Um pedido que contradiz uma decisão aceita para e propõe
substituí-la; um conflito entre duas regras do mesmo nível também para.
Todo cartão de tarefa carrega a ordem em uma linha.

## `doctrina show <ref>`

Leitura pontual de um fragmento de artefato em vez do arquivo inteiro.

```
doctrina show cli-R12     # requisito 12 da spec cli (ordem do arquivo)
doctrina show cli-C3      # critério de aceitação 3 (numeração da spec)
doctrina show 0007        # ADR 0007 (a decisão inteira)
doctrina show cli         # só o bloco de headers + Purpose da spec
```

Um agente que precisa de um requisito não deveria reler uma spec de
400 linhas. Referências `R` são posicionais (deslocam quando um
requisito é inserido acima — cite-as para leituras pontuais e
conversa, não como identificadores imutáveis); referências `C` usam
os números explícitos dos próprios critérios. As duas contam apenas
conteúdo autoral: um bullet dentro de um comentário HTML — a legenda
EARS que o scaffold da spec traz, por exemplo — é anotação e nunca
entra na numeração. Read-only.

O `replace-requirement <seção> <n>` de um delta de spec numera de
outro jeito, e de propósito: conta dentro de uma `### <seção>`, então
o número dele não se mexe quando outra seção cresce. O `doctrina show
<cap>-RN` imprime a seção em que o requisito caiu, e é isso que
transforma uma referência `R` no par de coordenadas do delta.

## `doctrina handoff`

Imprime uma nota de handoff de sessão em Markdown — o que a próxima
sessão (um agente novo, um colega, o você de amanhã) precisa para
retomar.

**Na raiz de um workspace** ele é a nota de retomada do planejador: cada
projeto com modo e estado, cada entrega aberta com a change e as tarefas
de cada repositório roteado, quantas afirmações da Release estão marcadas
e as próximas ações.

```
doctrina handoff
doctrina handoff > handoff.md
```

Contém: o resumo dos gates, cada change aberta com progresso task a
task (itens não marcados listados) e o comando exato de retomada
(`doctrina work --resume <id>`), e as próximas ações priorizadas.
Deliberadamente uma **view derivada, não um arquivo armazenado** — a
árvore é a verdade e nunca envelhece; regenere sob demanda. Read-only.

## `doctrina doctor`

Diagnóstico agregado: o comando único para quando algo parece errado
e você não sabe qual gate consultar. Na raiz de um workspace ele relata os
achados do próprio workspace — os que o `validate` confere ali —, sai com
`1` num erro e imprime `cd <caminho> && doctrina doctor` para cada projeto.

```
doctrina doctor
```

Sequencia os checks existentes — os checks estruturais (`validate`), o
check de drift do index, as razões de coverage/trace, o lint de
checkout limpo (`verify --clean`), o check de forma dos templates, a
superfície de **runtime** e a presença de config do verify — e reporta
cada área como ok/warn/FAIL **com o comando exato de correção**. A linha
`config` reporta o arquivo primeiro: um `config.json` que não parseia ou
com valor rejeitado a reprova nomeando o erro (os valores de fallback não
são o arquivo), e uma chave desconhecida avisa com as chaves aceitas. Um
driver sobre as mesmas coleções que os gates renderizam (como o
`close`): não adiciona checks próprios, então nunca discorda dos gates
que apresenta, e a execução inteira é um processo só — ele não inicia a
CLI de novo para responder a uma linha. O `close` funciona igual: um passo
que a sequência dele declara mas o driver não implementa é reportado como
não implementado, nomeando o comando que responde, em vez de virar um
segundo processo. Uma pergunta, uma resposta, nos dois drivers.
Read-only, o que aqui também
quer dizer que ele nunca repara: `validate --fix` cura um índice em
drift, o `doctor` apenas reporta. Sai 1 quando alguma área falha.

Duas linhas leem a máquina e o clone, não os artefatos. A `cli` nomeia a
instalação que está rodando e todo outro `doctrina` que o PATH guarda, cada
um com a versão: os hooks que os adapters escrevem chamam `doctrina` pelo
nome, então uma segunda instalação à frente no PATH — outra versão de Node,
um prefixo do npm que mudou — é a que eles rodam, e a que o `doctrina
--version` responde. Ela avisa quando o primeiro `doctrina` do PATH não é o
que está rodando, quando há mais de um, e quando não há nenhum enquanto um
hook o chama pelo nome. A `merges` diz se o `doctrina hooks install` já
preparou este clone para fundir o `index.json` e o ledger sem passo manual;
fora de um repositório git, e num repositório-sombra, a linha não aparece.

A linha de runtime reporta um projeto com contratos mas sem linhas de
Wiring ou Selectors como **não checado**, nunca como ok: uma superfície
não declarada não é uma superfície verificada.

A linha **budgets** reporta os dois tetos de tamanho que são *acoplados*:
`agents-md-lines` e `surface-block-lines`. O bloco gerado da superfície de
comandos é escrito dentro do AGENTS.md, então um comando novo no catálogo
gasta uma linha de cada um — a folga que a linha imprime é a menor das
duas, não uma delas isolada. Ambos são declarados como budgets de
**output**, então o `analyze` recusa uma change que resolva um estouro
subindo o teto; a linha reporta a folga *antes* de ela acabar, enquanto
ainda há escolha sobre o que cortar. Os dois números vêm do seu dono
(`agentsMdBudget`, `surfaceBudget`), então esta linha nunca cita um
tamanho de que o `validate` ou o `upgrade` discordem.

| Flag | Função |
|------|--------|
| `--env` | Também checa o `.env` local contra os nomes e enums declarados. Reporta apenas pertinência — um valor rejeitado **nunca é impresso**, então a saída é segura de colar numa issue ou num log de CI. |

## `doctrina report` — depreciado

> **Depreciado** (0.17.0). Use `doctrina status --view report`, que imprime
> exatamente este digest, do mesmo coletor, e `doctrina status --view
> agent-changelog` no lugar de `--agent-changelog`. O nome antigo continua
> funcionando, avisa no stderr, traz um campo `deprecated` no envelope do
> `--json` e será removido num minor futuro. Os dois imprimiam digests
> diferentes até a change 0176: o `report` trazia as taxas de revert e de
> re-edit e o `--view report` as perdia.

Digest em Markdown para um período — a visão de standup / descrição
de PR.

```
doctrina status --view report             # preferido
doctrina status --view report --since 30
doctrina report                           # alias depreciado
```

| Flag | Default | Função |
|------|---------|--------|
| `--since <dias>` | `7` | Tamanho da janela em dias. |

Seções: estado dos gates, changes arquivadas na janela (do ledger do
index), churn por capability (do ledger do archive), trabalho aberto
com progresso de tasks, contagens de artefatos e um resumo do git
local (commits, share de fix, arquivos de maior churn). Read-only; sem
rede. `doctrina metrics` tem os números git mais profundos.

Sem histórico para ler, a seção de git nomeia a única condição que de fato
vale — git ausente, não é um repositório, ou um repositório sem commits
ainda — vinda da mesma porta `lib/git.js` que o `metrics` e o `context`
consultam, então os três nunca discordam sobre um mesmo repositório.

### Rascunhando o changelog do agente

`--view agent-changelog` responde outra pergunta, para outro público: o que
um agente que chega na próxima release precisa fazer de diferente? Ele
propõe um bullet candidato por change arquivada que tocou uma
**superfície documentada** — um comando, uma flag, um código de saída —
do mais novo para o mais antigo, limitado aos cinco bullets que o bloco
permite. A janela é "desde a última tag", a menos que `--since` diga
outra, e a saída declara qual janela usou.

```
doctrina status --view agent-changelog
```

Ele **propõe**; uma pessoa corta e reescreve. O rascunho sabe qual
superfície a change tocou, não o que um agente deve fazer a respeito, e
esse juízo não é da CLI (ADR 0005). Uma change que não tocou superfície
documentada não propõe nada — o que é uma resposta válida, não uma
resposta vazia. O teto também não é preferência de estilo: o
`AGENTS.md` é contexto sempre carregado com orçamento de linhas rígido,
então candidatos que não couberem são listados e deixados para você
escolher, nunca descartados em silêncio.

## `doctrina completion <bash|zsh|pwsh>`

Imprime um script de completion de shell, gerado do mesmo catálogo de
operações que alimenta o `--help` — o completion nunca conhece uma
superfície diferente da que o CLI entrega.

```
doctrina completion bash >> ~/.bashrc
doctrina completion zsh  > "${fpath[1]}/_doctrina"
doctrina completion pwsh >> $PROFILE
```

Completa comandos e seus subcomandos (flags não são completadas).
Operações depreciadas ficam de fora: continuam rodando, mas o tab oferece
só os substitutos. Saída estática — regenere após atualizar o CLI.

## `doctrina workspace init` / `add` / `attach` / `detach` / `list` / `tool` / `guard`

O contexto de vários repositórios num lugar só (ADR 0029). Uma entrega
que atravessa `front-core`, `front-feature` e `back-end` precisa de um
lugar que diga quais repositórios existem, o que cada um é e de quem
depende — e um repositório que não pode carregar `.doctrina/` ainda
precisa que o seu contexto fique guardado em algum lugar.

```
doctrina workspace init ~/work/acme-ws --name acme      # um repositório git privado
cd ~/work/acme-ws
doctrina workspace add ../back-end --role back --about "API REST"
doctrina workspace add ../front-core --role front --about "design system" --depends-on back-end
doctrina workspace list
doctrina workspace list --docs     # specs, changes abertas e arquivadas e decisões de cada projeto; as deliveries
doctrina workspace attach front-core --path ~/src/front-core   # depois de um clone novo
doctrina workspace detach front-core
```

O `add` registra como **in-repo** um repositório que já tem
`.doctrina/`. Um sem ele vira **sombra**: o AGENTS.md, o `.doctrina/` e o
adaptador do agente (`--agent`, padrão `cursor`) nascem em
`projects/<nome>/` no workspace e são **ligados** ao repositório — o
`.doctrina/` como um link de diretório (junção no Windows), cada outro
arquivo como um link próprio — e escondidos do git do repositório por um
bloco marcado em `.git/info/exclude`, que o git nunca versiona. Um
caminho que o repositório já tem é mantido e reportado. Dentro do
repositório todo comando funciona como antes: `work`, `context` e `close`
leem e gravam a sombra pelo link.

O `list` mostra o modo e o estado de cada projeto — `ready`, `pending`
(sem spec ainda: absorva com `doctrina intake --from-code`) ou `missing`
(o caminho sumiu) — e as changes abertas, e atualiza os arquivos do
orquestrador quando o estado de um projeto ou o `workspace.json` mudou
desde que foram escritos (um projeto absorvido, um modelo de executor).
Um projeto que converte o seu intake (`doctrina intake --converted`, rodado
dentro dele) os atualiza sozinho, e o `AGENTS.md` da raiz diz `ready` sem
esperar o `list`. O
workspace é encontrado por
`$DOCTRINA_WORKSPACE`, pelo diretório atual ou um ancestral com
`workspace.json`, pelo link de uma sombra, ou pelo ponteiro que o `init`
grava em `$DOCTRINA_HOME` (padrão `~/.doctrina`). Faça os commits do
workspace você mesmo: ele é o histórico de versões do contexto de cada
projeto sombra.

O `--depends-on` é a ordem que o `delivery route` segue; `attach <nome>
--depends-on <a,b>` a substitui num projeto já registrado. O
`doctrina validate` na raiz do workspace avisa quando o `package.json` de
um projeto depende do pacote que outro projeto publica e o registro não
diz isso.

**Ferramentas e a guarda** (ADR 0031). O `doctrina workspace tool <nome>`
declara uma ferramenta que o trabalho usa — presets `jira`, `confluence`,
`figma`, `playwright`, `datadog`, `databricks`, `sql`, ou qualquer nome com
`--server <o nome do servidor MCP na configuração do seu agente>` — com os
papéis que a usam (`--for planner,qa`), o propósito e o acesso:
**leitura**, a menos que `--access write`; `--remove` a tira. O Doctrina
nunca chama uma ferramenta e nunca grava a configuração dos servidores.
Ele instala um hook de pré-chamada que roda `doctrina workspace guard
--hook cursor|claude` (Cursor `beforeMCPExecution`, Claude Code
`PreToolUse` em `mcp__.*`): uma escrita por uma ferramenta só de leitura é
negada, uma escrita por uma ferramenta de leitura e escrita pergunta ao
humano, uma leitura passa, e um servidor que o workspace não declara não
recebe opinião. Um SQL na chamada decide se ela escreve; senão, os verbos
do nome da ferramenta. Entrada ilegível nunca bloqueia o agente. O hook
vai também para os arquivos de hook de cada sombra — o executor trabalha
dentro do repositório, onde o Cursor e o Claude Code leem os hooks daquela
pasta; um projeto in-repo é dono dos seus arquivos, então o `validate` na
raiz avisa quando eles não rodam a guarda.

**Uma lista das chamadas que a ferramenta pode fazer.** Se uma chamada
escreve é lido do nome e da entrada dela, o que é um palpite: um verbo que a
guarda nunca viu passa por leitura. O `doctrina workspace tool jira --only
"getJiraIssue,search*"` inverte a pergunta — as chamadas nomeadas (pelo nome
da tool MCP, `*` para qualquer trecho, sem diferenciar caixa) seguem para
esse julgamento, e toda outra chamada pelo servidor da ferramenta é
**negada**, com o comando que a acrescentaria. As listas de várias
ferramentas no mesmo servidor se somam; uma ferramenta sem lista não
acrescenta nada a um servidor que tem uma. `--only none` tira a lista.

O SQL é lido onde quer que a entrada o carregue — qualquer chave, uma
lista, um objeto aninhado — e `CALL`, `EXEC`, `COPY` e `SELECT … INTO`
contam como escrita; um argumento `action`, `operation` ou `method`
(`delete`, `POST`) e uma `mutation` GraphQL também, e um verbo de escrita
dentro de um nome sem separador (`createissue`). A guarda casa o servidor
MCP pela chave exata na configuração do agente, então o `workspace tool` e o
`validate` na raiz avisam quando nenhum `.cursor/mcp.json`, `.mcp.json`,
`~/.cursor/mcp.json` ou `~/.claude.json` nomeia o servidor declarado (uma
chave que só difere na caixa é nomeada). Com uma ferramenta declarada, o
hook da guarda no Cursor leva `failClosed: true`: o Cursor deixa a chamada
passar quando um hook quebra, estoura o tempo ou não consegue iniciar — o
`doctrina` fora do PATH com que ele roda os hooks basta —, então sem isso
uma ferramenta só de leitura escreveria sem guarda, em silêncio; sem nada
declarado ela continua fail-open, para uma instalação quebrada nunca
bloquear os outros servidores do operador. A guarda carrega só o registro e a
decisão — ela roda antes de cada chamada MCP, então carrega seis módulos em
vez do CLI inteiro. Uma sombra cuja pasta sumiu é
esqueletizada de novo pelo `workspace attach <nome>`, depois de um aviso
para restaurá-la antes pelo git do workspace.

Toda linha de comando que o CLI imprime — `next`, `delivery status`,
`route`, os playbooks — põe aspas nos caminhos e títulos que carrega: um
título do tracker com `$( )`, crase ou aspas vai entre aspas simples, e um
caminho com espaço entre aspas duplas, então a linha roda como impressa.

**Arquivos do orquestrador.** Toda escrita no workspace, e todo `list`, regenera, na raiz:
`AGENTS.md` (o hub do planejador), `.cursor/rules/00-doctrina-workspace.mdc`,
`.cursor/hooks.json` e `.claude/settings.json` (mesclados com os seus),
`.claude/agents/doctrina-executor.md` e `doctrina-reviewer.md` — mais
`doctrina-qa.md` e `doctrina-observer.md` quando uma ferramenta serve esses
papéis —, lidos pelo Claude Code e pelo Cursor, e `<nome>.code-workspace`,
que abre todos os repositórios numa janela. Configure o modelo dos
executores no `workspace.json` (`"agents": {"executor": {"model": "<id>"}}`);
o `doctrina prime` na raiz do workspace é o primer do orquestrador.

| Flag | Significado |
|------|-------------|
| `--name <n>` | Nome do workspace (`init`) ou do projeto (`add`; padrão: o nome da pasta). |
| `--mode in-repo\|shadow` | Troca o modo que o `add` deduz. |
| `--role <r>` / `--about "<texto>"` | O que o projeto é, para rotear uma entrega. |
| `--depends-on <a,b>` | Projetos registrados de que este depende. |
| `--agent <nome>` | Adaptador criado na sombra (padrão `cursor`). |
| `--path <dir>` | `attach`: o repositório mudou de lugar ou foi clonado em outro. |
| `--no-git` | `init`: não roda `git init` no workspace. |
| `--server` / `--access read\|write` / `--for <papéis>` / `--purpose` | `tool`: o servidor MCP, o acesso e os papéis (planner, executor, qa, observer, reviewer). |
| `--remove` | `tool`: tira a ferramenta. |
| `--hook cursor\|claude` | `guard`: o agente cujo payload de pré-chamada chega pelo stdin. |

## `doctrina delivery new` / `route` / `list` / `status` / `tick` / `observe` / `check` / `close`

Um item de trabalho que atravessa repositórios — uma história, uma tela,
uma correção — planejado, roteado, delegado e fechado a partir de um
workspace (ADR 0030). O arquivo da entrega guarda o que nenhum repositório
sozinho possui: a história, as fontes, o plano entre projetos, a subida e
o que foi observado depois dela. Cada repositório roteado carrega UMA
change para ela, aberta lá com `work --delivery`; o estado da entrega é
lido dessas changes.

```
cd ~/work/acme-ws
doctrina delivery new "Tela de login com bloqueio" --ref SHOP-42
doctrina delivery route 1 front-core,back-end      # dependências primeiro: back-end → front-core
cd ../back-end && doctrina work "Tela de login com bloqueio" --delivery 0001-tela-de-login-com-bloqueio
doctrina change card <change-id>                   # entrega a próxima tarefa a um executor
doctrina delivery status 1
doctrina delivery status 1 --cards                 # e o próximo cartão de cada repositório
doctrina delivery observe 1 "taxa de erro e p95 do checkout, 24h depois da release: estáveis"
doctrina delivery check 1 && doctrina delivery close 1
```

O `new` grava `deliveries/<NNNN-slug>/delivery.md` (cabeçalhos `Status`,
`Date`, `Ref`, `Projects`; seções Story, Sources, Plan, Release,
Observability) e imprime o **playbook da entrega**: ler o item do
rastreador e copiar a história literalmente, rotear, abrir uma change por
repositório, delegar os cartões — um escritor por repositório de cada
vez —, revisar e fechar cada change você mesmo, subir e observar, e então
fechar a entrega. Sem `--projects` ele ranqueia os projetos do workspace
contra o título (uma sugestão, nunca uma decisão). `--story "<texto>"`
grava a história sob `## Story`, literal — o pedido do humano quando não
há item de tracker. O `route` grava os
projetos em ordem de dependência e imprime a linha de `work` de cada um. O
`status` lista, por projeto, as changes que carregam a entrega, e com
`--cards` imprime o próximo cartão de tarefa de cada change aberta, lido do
repositório dela — o que cada executor faz em seguida, da raiz do workspace
(ADR 0041); o `check`
sai `1` enquanto um projeto roteado não tem change para ela ou tem uma
ainda aberta, e enquanto falta o registro da própria entrega — um
`## Story` vazio, uma caixa de `## Release` desmarcada, ou um
`## Observability` que não registra nada observado depois da subida; o
`close` roda o check e então grava `Status: closed` e a data `Closed`, e
nomeia os caminhos não commitados de cada repositório — o workspace
versiona o contexto, nunca o código. O
`list` mostra a idade de cada entrega — o lead time depois de fechada — e
a mediana das fechadas. O `<id>` é o nome da pasta ou o número dela.


Um projeto ainda **pendente** (sem spec) ou cujo repositório sumiu é
recusado pelo `new --projects` e pelo `route` com saída `3`: uma change lá
não teria spec para mudar. Absorva-o antes (`doctrina intake --from-code`;
com o inventário já gravado, um `doctrina intake` sem flag reimprime o
playbook dele), ou passe `--force`. O `route` também recusa (saída `3`)
tirar um projeto que carrega uma change aberta da entrega — a change ficaria
órfã — a menos que `--force`, e o `validate` na raiz avisa de uma change que
nomeia uma entrega que não roteia o projeto dela. Um repositório que mudou
de lugar é reportado como tal, com `workspace attach --path`. Uma change
cujas tarefas ainda são os placeholders do scaffold volta para
`doctrina work --resume <id>`, nunca sai como cartão.
O `status` imprime, para cada change aberta com tarefas
pendentes, o comando que lê o próximo cartão de dentro do repositório dela,
e nomeia toda outra change aberta num repositório roteado — um segundo
escritor a sequenciar, um escritor por repositório de cada vez. O `tick`
lista as caixas de `## Release` e as marca pelo número ou com `--all`: são
afirmações que o `check` cobra, então passam pelo CLI. Ele conta só o que
passou de aberta para marcada — uma caixa já marcada, ou citada duas vezes,
não é marcada de novo — e mantém o fim de linha do arquivo. O `observe`
acrescenta uma linha em `## Observability` — o monitor, painel ou consulta,
a janela e o que mostrou —, então o registro que o `check` cobra é escrito
pelo CLI, como as afirmações da Release; com `--na "<motivo>"` registra por
que nada foi observado (trabalho local, nada implantado) como `n/a:
<motivo>`. Cada chamada acrescenta uma linha, o comentário do template fica,
e uma entrega fechada é recusada (saída `3`). O `check`, o `next` e o
playbook o nomeiam. Uma change aberta sem
`--delivery` entra numa com `doctrina work --resume <change> --delivery
<id>`; o `prime` num repositório nomeia a entrega a que uma change aberta
pertence.

| Flag | Significado |
|------|-------------|
| `--ref <id-no-rastreador>` | O item do rastreador de onde a entrega vem. |
| `--projects <a,b>` | Roteia na criação, em vez de com `route`. |
| `--date <AAAA-MM-DD>` | Data gravada pelo `new` / `close` (padrão: hoje). |
| `--force` | `new` / `route`: roteia um projeto ainda pendente ou ausente. |
| `--all` | `tick`: marca todas as caixas de Release. |
| `--na "<motivo>"` | `tick`: marca as caixas como não aplicáveis, com o motivo; `observe`: registra por que nada foi observado. |

## `doctrina ci --emit <target>`

Emite o pipeline de CI da sequência de gates declarada, no stdout.

```
doctrina ci --emit github > action.yml
```

Quais gates um pipeline roda é declarado uma vez, em `SEQUENCES.ci`
(`packages/doctrina-cli/src/lib/gates.js`) — a mesma declaração que o
`close` executa passo a passo e que o `doctor` reporta como linhas.
Antes disso havia quatro listas mantidas à mão (o array do close, as
linhas do doctor, o `action.yml`, o `verify.json`) e nada que percebesse
quando divergiam, e foi assim que um gate pôde estar no close e ausente
do CI por um release inteiro.

A action continua **versionada no repositório** em vez de gerada sob
demanda: um projeto que escreve `uses: <owner>/<repo>@v1` não tem CLI
para gerá-la, e uma action composta que só existe depois de um npm
install não é uma action. O fluxo é: mude a declaração, re-emita,
comite o resultado. Um teste de drift compara o `action.yml` versionado
com a saída deste comando byte a byte, então um arquivo desatualizado
quebra a suíte em vez de ir para produção em silêncio.

Somente leitura — não escreve nada, então redirecione você mesmo.

| Target | Saída |
|--------|-------|
| `github` | Uma GitHub Action composta (o `action.yml` deste repositório). |

## `doctrina upgrade`

Traz um projeto existente para o CLI instalado após um npm update.
O projeto mantém o esqueleto da versão que o init-ou — carimbo do
framework defasado, um AGENTS.md anterior aos comandos novos, seções
recomendadas faltando — e nenhum outro comando fechava esse gap.

```
doctrina upgrade            # preview (sai 1 quando há passos pendentes)
doctrina upgrade --write    # aplica
```

**`--preset <dir>`** primeiro aplica o preset de uma organização sobre o
projeto — veja [Templates](templates.md#o-preset-de-uma-organização). O
plano nomeia cada arquivo que copiaria, cada um que mantém porque o projeto
tem o seu, e cada chave de config que define ou deixa; `--write` aplica. Um
preset é uma pasta em disco (um repositório que o time clona, um
submódulo): a CLI não faz chamada de rede para buscar um.

Um orquestrador sobre as peças que já existem, em ordem:

1. **Forma do scaffold** — **regenera o bloco doctrina:surface do
   AGENTS.md** a partir do catálogo do CLI instalado (o bloco é
   propriedade do CLI, ADR 0015 — é assim que agentes lendo o hub
   descobrem comandos adicionados desde o init; uma seção de superfície
   legada escrita à mão é substituída pelo bloco gerenciado), e anexa
   seções recomendadas / campos do index.json faltantes (apenas-aditivo
   fora do bloco).

   O bloco carrega um **gatilho por comando** — o que ele faz e o momento
   em que você o usa (ADR 0020) — e tem um orçamento declarado de 40 linhas
   que o preview do upgrade cobra. Ao lado dele, um bloco gerado
   `## What changed in <versão>` de três a seis linhas diz apenas o que
   altera o comportamento do agente, para que um agente lendo o AGENTS.md
   após um upgrade descubra o que é novo sem que ninguém mande olhar.

   O bloco tem **uma posição canônica**, definida pelo template
   entregue e usada tanto pelo `init` quanto pelo `upgrade`: logo após
   "Working from intent". Um projeto sem bloco recebe um posicionado
   ali, em vez de anexado ao fim, para o upgrade não enterrar a
   superfície de comandos atrás de tudo que o agente lê primeiro. Rodar
   duas vezes é no-op. No preview, a mudança pendente aparece como um
   diff real — as linhas que mudariam, ou o corpo do bloco e seu
   destino — em vez de um resumo de uma linha.
2. `index rebuild` — regenera o index.json a partir da árvore e migra o
   carimbo `framework_version` para o CLI em execução.
3. `validate` (`--fix` sob `--write`) — mostra o que o upgrade não
   consegue corrigir (drift escrito à mão, checks novos do validate).

Um único `upgrade --write` cobre **todos os agentes instalados**: os
adapters (CLAUDE.md, GEMINI.md, `.cursor/rules/…`, …) são ponteiros
finos para o AGENTS.md e não carregam superfície de comandos própria,
então atualizar o bloco do hub É atualizar o que todo agente lê. O
passo 1 verifica que cada adapter instalado ainda aponta para o hub e
nomeia `adapter add <nome> --force` para o que não aponta — um reparo que
ele lista, sem fazer.

## Variáveis de ambiente

| Variável | Efeito |
|----------|--------|
| `NO_COLOR` | Desabilita ANSI no output (per https://no-color.org). |
| `FORCE_COLOR=0` | Mesmo que `NO_COLOR`. |
| `FORCE_COLOR` (qualquer outro valor) | Força cor mesmo quando stdout não é TTY. |
| `DOCTRINA_TODAY=AAAA-MM-DD` | A data que o CLI grava nos artefatos novos (ADRs, changes, ledger) em vez do relógio da máquina — para um sandbox com o relógio errado. O `validate` avisa quando o ADR mais novo tem data anterior à de um ADR anterior. |
