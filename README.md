# Minhas vagas

Um app de busca de emprego para uma pessoa só, que roda no seu computador (`127.0.0.1`). Não tem login, contas nem servidor na nuvem.

A ideia é fazer menos candidaturas genéricas e mais candidaturas bem escolhidas. O app encontra as vagas, analisa e ajuda a preparar o material. **Quem envia é você.** O app nunca se candidata, nunca manda mensagem e nunca descarta uma vaga por conta própria.

Foi feito para quem busca vagas de produto: Product Designer, UX, UX/UI e Product Engineer. As competências que ele reconhece estão em [`lib/taxonomia.ts`](lib/taxonomia.ts), e você pode adaptar para outras áreas.

## O que ele faz

- **Busca** vagas no LinkedIn (via MCP, opcional), no portal público da Gupy e nas páginas de carreira da InHire. Vagas repetidas não entram duas vezes, mesmo quando aparecem em duas fontes.
- **Score de 0 a 100 explicado.** São seis critérios: cargo, nível, formato e local, competências, segmento e idioma. Cada um mostra o peso, o motivo e a evidência que veio do seu perfil. O que a vaga não informa fica fora da conta.
- **Painel** com as vagas novas do dia, as que estão em preparação e as já enviadas, mais a lista "Merecem sua atenção", que explica por que cada vaga está ali.
- **Preparação da candidatura:**
  - sugestões de ajuste;
  - currículo ATS de uma coluna, editável, que você imprime em PDF;
  - mensagem para recrutador(a).

  Tudo usa só fatos do seu perfil. Com o Claude configurado, os textos ficam mais personalizados. Sem ele, o app funciona offline.
- **Candidaturas** num kanban de 5 etapas, com espaço para registrar candidaturas que você fez por fora.
- **Aprendizado:** as vagas que você marca como relevantes ou irrelevantes ajustam o score em até 15 pontos. Esse ajuste aparece separado do score, e as sugestões só valem se você aplicar.

## Instalação

### 1. Pré-requisitos

- **Node.js 24 ou mais recente.** O app usa o SQLite nativo (`node:sqlite`).
- **git**

Opcionais:
- [`uv`](https://docs.astral.sh/uv/), para a busca no LinkedIn e para gerar currículos em PDF pelo terminal.
- Uma conta na [Claude Platform](https://platform.claude.com), para os textos personalizados.

### 2. Baixar e instalar

```bash
git clone <url-deste-repositório> minhas-vagas
cd minhas-vagas
npm install
npm run setup
```

O `npm run setup` cria os arquivos abaixo a partir dos exemplos. Ele nunca sobrescreve um arquivo que já existe.

| Arquivo criado | Para que serve |
|---|---|
| `data/perfil.json` | Seu perfil. O exemplo é de uma pessoa fictícia. |
| `data/curriculos/` | Textos para gerar currículos em PDF pelo terminal (opcional). |
| `.env.local` | Caminhos e chaves opcionais. |

### 3. Colocar os seus dados

**Tudo o que é pessoal fica em `data/` e em `.env.local`.** As duas pastas estão no `.gitignore`, então não vão para o git nem para o GitHub.

Abra `data/perfil.json` e troque os dados da pessoa fictícia pelos seus, usando o seu currículo como base:

| Campo | O que colocar |
|---|---|
| `nome`, `email`, `linkedin`, `portfolio` | Vão no cabeçalho do currículo e na mensagem. O telefone não fica salvo: no currículo aparece `[telefone]` para você preencher na hora. |
| `objetivo` | Os cargos que você busca. |
| `resumo` | O resumo do seu currículo. |
| `experiencias` | Empresa, cargo, área, `inicio` e `fim` no formato `AAAA-MM`, atividades e projetos. O tempo de experiência é calculado a partir dessas datas. |
| `formacao`, `complementar`, `idiomas` | Como estão no seu currículo. |
| `competencias` | As ferramentas e práticas que você domina de verdade. Só elas entram no currículo gerado. |
| `nao_confirmado` | O que você **não** quer que apareça como competência sua. |
| `dominios` | Os segmentos em que você já trabalhou (Fintech, Healthtech…). Contam no score. |
| `mensagem_modelo` | Opcional. Sua apresentação e um resultado real, em português e inglês, para a mensagem ao recrutador. |
| `respostas_formulario` | Opcional. Anotações suas (pretensão, início, contrato), que o app não usa. |

O app relê esse arquivo a cada análise. Ao salvar, é só recarregar a página.

### 4. Rodar

```bash
npm run dev        # abre em http://127.0.0.1:3200
```

Depois vá em **Preferências → Busca** e ajuste:
- os cargos;
- os níveis;
- se aceita vaga remota e de quais regiões;
- se aceita presencial ou híbrido e em quais cidades;
- os termos que excluem uma vaga (ex.: "Júnior", "Estágio");
- as empresas da InHire que quer acompanhar.

Em **Preferências → Pesos do score** você define quanto vale cada critério.

O banco (`data/vagas.db`) é criado sozinho na primeira vez que o app roda.

## Configurações opcionais

### Busca no LinkedIn (MCP)

A busca no LinkedIn usa o servidor [eliasbiondo/linkedin-mcp-server](https://github.com/eliasbiondo/linkedin-mcp-server). Ele só lê (`search_jobs` e `get_job_details`): não envia candidatura nem mensagem.

1. Instale o `uv`:
   ```bash
   curl -LsSf https://astral.sh/uv/install.sh | sh
   ```
2. Instale o servidor:
   ```bash
   git clone https://github.com/eliasbiondo/linkedin-mcp-server ~/linkedin-mcp-server
   cd ~/linkedin-mcp-server && uv sync && uv run patchright install
   ```
3. Aplique as correções deste repositório. O LinkedIn mudou as páginas de busca e de vaga em dez/2026, e o servidor original passou a devolver listas vazias.
   ```bash
   git apply <pasta-deste-app>/docs/linkedin-mcp-server.patch
   ```
4. Faça login:
   ```bash
   uv run linkedin-mcp-server --login
   ```
   O login acontece na janela do próprio servidor. **O app nunca vê sua senha nem seus cookies.**
5. No `.env.local`, adicione `LINKEDIN_MCP_DIR=/caminho/para/linkedin-mcp-server`.
6. Reinicie o app e use **Preferências → Conexão com o LinkedIn → Testar conexão**.

Limites conhecidos:
- A página nova do LinkedIn ignora os filtros de local, formato, nível e data. Por isso o app coloca local e formato no texto da busca (ex.: "UX Designer in Curitiba") e confere a data pela própria vaga.
- "Worldwide" traz vagas do país da sua conta.
- Abrir muitas páginas seguidas pode derrubar a sessão. Faça no máximo uma ou duas buscas por dia. Se a sessão cair, a busca para e avisa, e basta repetir o `--login`.

Sem o LinkedIn, a busca continua funcionando na Gupy e na InHire.

### Busca diária automática

Com o app aberto, adicione ao seu `crontab -e`:

```
0 8 * * * curl -s -X POST -H "x-busca: agendada" http://127.0.0.1:3200/api/busca-agendada
```

Se a busca não rodar, o painel avisa. O botão "Atualizar busca" faz uma busca manual, e ela aparece identificada como manual.

### Claude (textos personalizados)

Faça `ant auth login`, ou coloque `ANTHROPIC_API_KEY` no `.env.local`. Isso liga o botão "Preparar com Claude", que usa o `claude-opus-5-5`.

O app envia seu perfil (sem telefone) e a vaga. Ele descarta textos que citam números que não estão no seu perfil, e uma competência fora da sua lista nunca entra no currículo.

Para forçar o modelo local mesmo com credencial, use `CLAUDE_DESLIGADO=1`.

### Currículos em PDF pelo terminal

Isto é opcional, para quem quer gerar vários currículos ATS de uma vez.
- Os textos ficam em `data/curriculos/base.py`: cabeçalho, experiências, competências e formação.
- O que muda por vaga fica em `data/curriculos/vagas.py`.

```bash
cd scripts/curriculos
uv run --with pypdf --with patchright python -I gerar.py ~/Desktop/curriculos
uv run --with pypdf --with patchright python -I gerar.py ~/Desktop/curriculos --id <id-da-vaga>   # só um
```

Para o telefone, preencha `HEAD["telefone"]` ou aponte `HEAD["cv_original"]` para o PDF do seu currículo: o número é lido dele na hora e não fica salvo. Sem `data/curriculos/`, o script usa o exemplo fictício.

## Variáveis de ambiente

Todas são opcionais e ficam no `.env.local`. Veja [`.env.example`](.env.example).

| Variável | Padrão | Para quê |
|---|---|---|
| `DATABASE_PATH` | `./data/vagas.db` | Banco SQLite |
| `PERFIL_PATH` | `./data/perfil.json` | Seu perfil |
| `CURRICULOS_DIR` | `./data/curriculos` | Textos dos currículos em PDF |
| `LINKEDIN_MCP_DIR` / `LINKEDIN_MCP_URL` | — | Servidor do LinkedIn MCP |
| `ANTHROPIC_API_KEY` | — | Claude (ou `ant auth login`) |

## Scripts úteis

```bash
npm test                                                     # testes (usam um perfil fictício)
npm run typecheck                                            # checagem de tipos
npx tsx --tsconfig tsconfig.json scripts/adicionar-vaga.ts vaga.json   # adiciona uma vaga por JSON e já a coloca em preparação
npx tsx --tsconfig tsconfig.json scripts/registrar-envio.ts <id> "nota" # marca uma vaga como enviada
```

## Como o score funciona

O score está em [`lib/analise.ts`](lib/analise.ts):
- Cada critério recebe uma nota de 0 a 1, ou "não informado".
- Os critérios "não informado" saem da conta.
- O score é a média ponderada × 100, com os pesos que você define.

Vaga sem descrição nunca entra em "Merece atenção".

## Privacidade

- Seus dados ficam só no seu computador, em `data/`.
- O app escuta apenas em `127.0.0.1`, então não fica acessível a outros computadores da rede.
- Nenhuma senha ou cookie do LinkedIn passa pelo app.
- O único dado que sai do computador é o que vai para o Claude, e só quando você clica em "Preparar com Claude".

## Licença

[MIT](LICENSE): use, modifique e distribua à vontade, mantendo o aviso de licença.
