---
type: skill
name: Api Design
description: Design RESTful APIs following best practices. Use when Designing new API endpoints, Restructuring existing APIs, or Planning API versioning strategy
skillSlug: api-design
phases: [P, R]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill sempre que estiver mexendo no contrato HTTP/SSE/IPC do Open Design ou criando uma nova capacidade exposta ao usuário. Casos típicos neste repo:

- Adicionar uma nova rota em `apps/daemon/src/*-routes.ts` (ex.: `chat-routes.ts`, `runs-routes.ts`, `media-routes.ts`).
- Criar ou alterar um DTO compartilhado em `packages/contracts/src/api/`.
- Introduzir um novo evento SSE, união de eventos ou shape de erro consumido por `apps/web` e produzido por `apps/daemon`.
- Estender o `od` CLI em `apps/daemon/src/cli.ts` (e o `SUBCOMMAND_MAP`) com um novo subcomando que precisa do par UI/CLI.
- Evoluir o protocolo do sidecar (`packages/sidecar-proto`) — campos de stamp, mensagens IPC, status, semântica de erro.
- Versionar um formato persistido em SQLite ou em arquivos JSON de runtime.

Não use para mudanças puramente internas a uma app que não cruzam fronteira pública (refatorações de componente React, helpers privados em `apps/daemon/src/lib`).

## Instructions

1. **Identifique a fronteira pública afetada.** Antes de digitar TypeScript, classifique a mudança: HTTP endpoint, evento SSE, contrato compartilhado, protocolo de sidecar, formato persistido ou subcomando CLI. Use a Tabela "Surface area" do `.github/pull_request_template.md` como checklist mental.
2. **Comece pelo contrato.** Toda DTO compartilhada entre web e daemon nasce em `packages/contracts/src/api/`. Mantenha o pacote puro TypeScript: sem Next.js, sem Express, sem APIs de Node FS/process, sem APIs de browser, sem SQLite, sem internals do daemon, sem protocolo de sidecar.
3. **Aplique a regra de dual-track UI/CLI.** Toda capacidade visível ao usuário precisa estar acessível por dois canais no mesmo PR:
   - HTTP endpoint em `apps/daemon/src/<area>-routes.ts` com tipo em `packages/contracts/src/api/`.
   - Superfície de UI em `apps/web/src/...`.
   - Subcomando `od <capability>` em `apps/daemon/src/cli.ts` registrado no `SUBCOMMAND_MAP`.
   Não fatie em PRs separados — quem usa o `od` CLI como ponto de integração (hermes-agent, openclaw, bots) fica quebrado se a CLI atrasar.
4. **Formato consistente para o CLI.** Toda forma de CLI suporta `--json` (saída machine-readable) e `--prompt-file <path|->` para prompts longos via heredoc/`xargs`/`jq`. Espelhe `od automation`, `od plugin`, `od ui`, `od project`, `od media`, `od mcp`, `od research`.
5. **Métodos HTTP, status e shapes.** Use verbos REST coerentes (`POST /api/runs`, `POST /api/runs/:id/tool-result`, `GET /api/projects/:id`). Erros seguem o shape definido em `packages/contracts/src/api/errors.ts` (não invente um novo formato por rota).
6. **Eventos SSE são uniões discriminadas.** Adicione novos eventos na união central em `packages/contracts` antes de emitir do daemon. O produtor (`apps/daemon`) e o consumidor (`apps/web/src/providers/daemon.ts`) precisam compilar contra o mesmo tipo.
7. **Stamps do sidecar têm exatamente 5 campos.** `app`, `mode`, `namespace`, `ipc`, `source`. Não adicione um sexto sem justificativa documentada em `packages/sidecar-proto`.
8. **Compatibilidade e migração.** Mudanças em formato persistido (SQLite, JSON em `.tmp/<source>/<namespace>/`) precisam de plano explícito: script de migração, backfill ou janela de leitura compatível por uma release.
9. **Atualize o `apps/<app>/AGENTS.md`** do módulo afetado quando criar novo padrão, mas não duplique conteúdo no `AGENTS.md` raiz.
10. **Valide.** Rode `pnpm guard`, `pnpm typecheck`, `pnpm --filter @open-design/contracts build`, `pnpm --filter @open-design/daemon test`, `pnpm --filter @open-design/web test` e o e2e relevante em `e2e/tests/`.

## Examples

**Endpoint canônico — `POST /api/runs/:id/tool-result`** (referência viva em `apps/daemon/src/server.ts`):

```ts
// packages/contracts/src/api/runs.ts
export interface SubmitToolResultRequest {
  toolUseId: string;
  content: string;
  isError?: boolean;
}

export interface SubmitToolResultResponse {
  ok: true;
}
```

```ts
// apps/daemon/src/runs-routes.ts
router.post('/api/runs/:id/tool-result', async (req, res) => {
  const body = req.body as SubmitToolResultRequest;
  // ...escreve JSONL user message com tool_result; remove id de pendingHostAnswers
});
```

```ts
// apps/web/src/providers/daemon.ts
export async function submitChatRunToolResult(runId: string, payload: SubmitToolResultRequest) {
  return fetchJson<SubmitToolResultResponse>(`/api/runs/${runId}/tool-result`, { method: 'POST', body: payload });
}
```

```ts
// apps/daemon/src/cli.ts (mesmo PR — fechando o dual-track)
SUBCOMMAND_MAP['runs:tool-result'] = async (args) => { /* monta payload e chama o endpoint */ };
```

**Antipadrão (bloquearia no code review):** criar `apps/web/src/lib/runs-api.ts` com tipos inline duplicando o que existe no daemon, sem passar por `packages/contracts`. Viola a regra de "shared web/daemon API shapes belongs in `packages/contracts`" do `docs/code-review-guidelines.md §2`.

## Guidelines

- **Lane "Contract and protocol changes" do `docs/code-review-guidelines.md §4.2`** é o seu padrão de aceite. Contrato sobe antes (ou no mesmo PR que) os consumidores.
- **`packages/contracts` é puro TypeScript.** Qualquer import de Express/Next/Node FS bloqueia no `pnpm guard`.
- **CLI e UI no mesmo PR.** Não aceite "faço a CLI depois". Se faltar uma das pontas, justifique no corpo do PR ou marque "Not applicable" com motivo (ex.: probe interno de healthcheck do daemon).
- **`--json` é contrato estável.** Adicionar/remover campo do JSON é mudança breaking para consumidores externos.
- **Sem novos aliases na raiz.** Não use `pnpm dev`, `pnpm test`, `pnpm build` — só `pnpm tools-dev`, `pnpm tools-pack`, `pnpm tools-pr`, `pnpm guard`, `pnpm typecheck`.
- **Rotas devem ser idempotentes onde fizer sentido.** GETs nunca mutam; DELETEs aceitam re-execução sem efeito colateral.
- **Logs nunca vazam segredos** (tokens, prompts completos, conteúdo de `media-config.json`).
- **Marque "API / contract" e "CLI / env var" no Surface area** do PR quando aplicável; reviewers usam isso para roteamento.

## Resource Strategy

- Adicione `scripts/` apenas quando a tarefa for frágil/repetitiva (ex.: gerador de tipos a partir do OpenAPI).
- `references/` só para detalhes muito grandes (tabela de status code do projeto, glossário de eventos SSE).
- `assets/` apenas se o output final consumir o arquivo.
- Mantenha `SKILL.md` como fonte primária; complemente com link cruzado para `packages/contracts/AGENTS.md` em vez de duplicar.
