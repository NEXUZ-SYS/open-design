---
type: doc
name: data-flow
description: How data moves through the system and external integrations
category: data-flow
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Data Flow & Integrations

No Open Design, **dados nascem e morrem localmente**. O usuário fala com a UI Web (ou com `od` via CLI), a UI/CLI fala com o daemon Express via `/api/*`, o daemon spawna o CLI do agente (Claude Code, Cursor, etc.), o agente produz tokens/tool calls que viram eventos SSE, e os artefatos finais aterram em `.od/artifacts/` para serem servidos de volta. Integrações externas (R2 channels para updater, GitHub Releases, Tavily para research, eventual S3 para storage) entram apenas em pontas específicas — nunca como dependência crítica do fluxo de chat.

A regra invariante é: **fluxo de dados entre superfícies só pelo daemon HTTP**. Web não importa daemon interno; daemon não conhece UI; sidecars não tocam business state.

## Module Dependencies

Dependências entre camadas (alta → baixa):

- **Controllers** (`apps/daemon/src/*-routes.ts`, `apps/daemon/src/server.ts`) → Services + Models + Repositories + Contracts.
- **Services** (`apps/daemon/src/routines.ts`, `apps/daemon/src/orbit.ts`, `apps/daemon/src/live-artifacts/store.ts`, `apps/daemon/src/connectors/*`) → Models + Repositories + Utils.
- **Models** (`apps/daemon/src/runtimes/*`, `apps/daemon/src/live-artifacts/*`, `apps/web/src/providers/registry.ts`, `apps/web/src/types.ts`) → Controllers (callbacks) e Utils.
- **Repositories** (`apps/daemon/src/storage/*`, `apps/daemon/src/registry/*`, `apps/daemon/src/plugins/*`) → Models (sqlite, fs).
- **Components UI** (`apps/web/src/components/*`) → Controllers (`apps/web/src/providers/*`) → daemon HTTP → Daemon Controllers. Não atravessa diretamente.
- **Utils** (`apps/web/src/lib/*`, `apps/daemon/src/runtimes/defs/*`, `packages/contracts/src/sse/*`) → Config + Controllers.
- **Config** (`apps/daemon/src/app-config.ts`, configs em `tools/*`, `packages/*`) → Controllers.
- **Contracts** (`packages/contracts/src/`) → nada do projeto (camada pura, sem deps de Next/Express/fs/SQLite).
- **Sidecar/Platform** (`packages/sidecar-proto`, `packages/sidecar`, `packages/platform`, `packages/host`) → consumido por entry packaged, tools-dev/tools-pack e wrappers `apps/<app>/sidecar/`. Nunca por business code.

## Service Layer

- [`RoutineService`](../../apps/daemon/src/routines.ts) — `apps/daemon/src/routines.ts:405`. Serve `/api/routines`; espelha a aba Automations e o CLI `od automation`.
- [`OrbitService`](../../apps/daemon/src/orbit.ts) — `apps/daemon/src/orbit.ts:451`. Orquestra runs do modo Orbit.
- [`LocalProjectStorage`](../../apps/daemon/src/storage/project-storage.ts) e [`S3ProjectStorage`](../../apps/daemon/src/storage/project-storage.ts) — `apps/daemon/src/storage/project-storage.ts:73` / `:202`. Persistência de projetos (local-first + sync opcional S3); `StorageError` é a borda de erro.
- [`acquireLiveArtifactRefreshLock`](../../apps/daemon/src/live-artifacts/store.ts) — `apps/daemon/src/live-artifacts/store.ts:778`. Lock cooperativo para refresh de artefatos em tempo real.
- [`ToolTokenRegistry`](../../apps/daemon/src/tool-tokens.ts) — `apps/daemon/src/tool-tokens.ts:118`. Tracking de tokens de tool calls.
- [`PluginEventBuffer`](../../apps/daemon/src/plugins/events.ts) — `apps/daemon/src/plugins/events.ts:50`. Buffer SSE de eventos de plugin.
- [`PendingAuthCache`](../../apps/daemon/src/mcp-oauth.ts) — `apps/daemon/src/mcp-oauth.ts:456`. Estado in-flight de OAuth de servidores MCP.
- Connectors em `apps/daemon/src/connectors/*` — integrações externas (e.g. share, deploy).
- Backends de registry em `apps/daemon/src/registry/*` — `StaticRegistryBackend`, `GithubRegistryBackend`, `DatabaseRegistryBackend`.
- Research em `apps/daemon/src/research/*` — `TavilyError`, `ResearchError`.

## High-level Flow

Pipeline de uma sessão de chat completa:

1. **Input do usuário** chega na UI (`apps/web/src/components/ChatComposer.tsx`) ou no CLI (`od chat ...` em `apps/daemon/src/cli.ts`).
2. **Cliente posta** em `/api/runs` (ou endpoint de domínio equivalente). UI passa pelo provider `apps/web/src/providers/daemon.ts`; o CLI bate direto no daemon.
3. **Daemon HTTP** (`apps/daemon/src/server.ts`) despacha para o route handler do domínio (`apps/daemon/src/runs-routes.ts`, `chat-routes.ts`, etc.).
4. **Resolução de agente** (`apps/daemon/src/runtimes/launch.ts`) retorna `AgentLaunchResolution`; `RuntimeAgentDef` (`apps/daemon/src/runtimes/defs/claude.ts`, etc.) determina `promptInputFormat` (`stream-json` para Claude, `text` para os demais).
5. **Spawn do CLI** do agente como child process; o daemon escreve o prompt em stdin (uma JSONL `user` message para `stream-json`, plain text caso contrário).
6. **Stream de eventos** do child volta como SSE: `assistant_text`, `tool_use`, `turn_end`, `usage`, `error`. Parser `apps/daemon/src/runtimes/claude-stream.ts` normaliza para o schema de `packages/contracts/src/sse/*`.
7. **Tool result loop** (Claude apenas): quando o agente emite `tool_use` de `AskUserQuestion`, o daemon registra o `tool_use_id` em `run.pendingHostAnswers` e mantém stdin aberto. A UI ou o CLI postam em `POST /api/runs/:id/tool-result` (`{ toolUseId, content, isError? }`); `submitChatRunToolResult` em `apps/web/src/providers/daemon.ts` é o caller Web. O daemon escreve a `user`+`tool_result` na stdin e remove o id; só fecha quando `pendingHostAnswers` está vazio e `turn_end`/`usage` chega com `stop_reason` ≠ `tool_use`.
8. **Artefatos**: tool calls que produzem artefatos (decks, HTML previews, imagens, etc.) caem em `.od/artifacts/`. Refresh coordenado por `acquireLiveArtifactRefreshLock`. O Web monta o preview no `FileViewer.tsx`, que decide URL-load vs srcDoc via `apps/web/src/components/file-viewer-render-mode.ts` (bridges como deck/comment/palette/edit/tweaks só funcionam no caminho srcDoc).
9. **TodoWrite UI**: snapshots de TodoWrite são lidos por `latestTodoWriteInputFromMessages` (`apps/web/src/runtime/todos.ts`) e renderizados no `PinnedTodoSlot` em `ChatPane.tsx` (uma única TodoCard canônica acima do composer).
10. **Persistência**: estados de run, mensagens, projetos e configs caem em `.od/app.sqlite` (via `better-sqlite3@11.10.0`). Artefatos em `.od/artifacts/`. Credenciais em `.od/media-config.json`.

Pipeline secundário — discovery de runtime pela casca desktop:

1. Desktop (`apps/desktop/`) consulta status via sidecar IPC.
2. `tools-dev` (ou packaged sidecar) expõe runtime info por POSIX socket `/tmp/open-design/ipc/<namespace>/<app>.sock`.
3. Desktop recebe a URL Web e abre.

## Internal Movement

- **HTTP/JSON**: contrato dominante entre Web e Daemon. DTOs em `packages/contracts/src/api/*`. Rewrites de dev em `apps/web/next.config.ts`.
- **SSE**: streaming de eventos longos (chat runs, plugin events, live artifacts). Unions de evento em `packages/contracts/src/sse/`. Consumido no Web por `apps/web/src/providers/project-events.ts` (e mock `MockEventSource` em `apps/web/tests/providers/project-events.test.ts:11`).
- **Sidecar IPC**: status/discovery entre daemon, web e desktop. Schema em `packages/sidecar-proto`. Transport e bootstrap em `packages/sidecar`.
- **Process spawn**: child process do CLI de agente, com stamp de 5 campos (`app`, `mode`, `namespace`, `ipc`, `source`). Stamp serialization em `packages/platform`.
- **SQLite**: persistência transacional (`better-sqlite3` em `apps/daemon/src/storage/daemon-db.ts`, `DaemonDbConfigError`).
- **Filesystem**: artefatos, design systems, skills, design templates, frames — todos lidos do FS pelo daemon. Em packaged, `OD_RESOURCE_ROOT` aponta apenas para `skills/`, `design-systems/`, `frames/` (não para output Next.js).
- **Postmessage entre iframes**: `FileViewer.tsx` mantém dois iframes (URL-load e srcDoc) simultâneos; filtra mensagens com `isOurIframe(ev.source)`. Sinais que devem vir só do iframe ativo (e.g. `od:tweaks-available`) re-checam `ev.source === iframeRef.current?.contentWindow`.

## External Integrations

- **CLIs de agente locais** — Claude Code, Cursor, Codex, etc.
  - Discovery: `packages/platform` toolchain helper + `apps/daemon/src/agents.ts`.
  - Auth: `AgentAuthProbeResult` em `apps/daemon/src/runtimes/auth.ts`; nada de prompt para tokens.
  - Failure: erros do child voltam como eventos SSE `error` e ficam em logs locais.
- **MCP (Model Context Protocol)**
  - Config: `AcpMcpServer` em `apps/daemon/src/mcp-config.ts:377`.
  - OAuth flow: `PendingAuthCache` em `apps/daemon/src/mcp-oauth.ts:456`.
  - Budgets: `BudgetExceededError` em `apps/daemon/src/mcp.ts:1009`.
  - Subcomando: `od mcp ...`.
- **Tavily research** (`apps/daemon/src/research/tavily.ts`) — busca/research opcional, com `TavilyError` e `ResearchError`. Subcomando: `od research ...`.
- **GitHub Releases** — consumido por `GithubRegistryBackend` (`apps/daemon/src/registry/github-backend.ts`) para registry de agentes; e por feeds de updater do app empacotado.
- **R2 channels** (Cloudflare) — buckets `beta`, `nightly`, `preview`, `stable` recebem artefatos de updater e feeds em `<channel>/latest`. Stable depende de nightly; preview é independente.
- **S3 storage** — `S3ProjectStorage` opcional para sync externo de projetos.
- **Pet share / Hatchery** — `scripts/sync-community-pets.ts` baixa metadados, `scripts/bake-community-pets.ts` materializa.
- **LiteLLM catalog** — `scripts/sync-litellm-models.ts` atualiza opções de modelo.
- **Plugin marketplaces** — `addMarketplace` em `apps/daemon/src/plugins/marketplaces.ts:164`; falhas tipadas em `AddMarketplaceFailure`. Web: `addPluginMarketplace` em `apps/web/src/state/projects.ts:865`.

Política de retry: integrações externas em scripts usam pool de concorrência (`runPool` em `scripts/sync-community-pets.ts`); endpoints HTTP do daemon delegam retry ao cliente; SSE usa reconnect natural do EventSource. Não há fila persistente — o produto é local e síncrono à intenção do usuário.

## Observability & Failure Modes

- **Logs**: `pnpm tools-dev logs --json` e `pnpm tools-dev logs --namespace <ns> --json`. Em dev, arquivos sob `<projectRoot>/.tmp/tools-dev/<namespace>/...`. Em packaged, paths namespace-scoped (nunca embedam porta).
- **Status**: `pnpm tools-dev status --json`, `pnpm tools-dev inspect desktop status --json`, `pnpm tools-dev inspect desktop screenshot --path <file>`.
- **Métricas**: critique metrics em `apps/daemon/src/metrics/index.ts` (utilitários `__resetCritiqueMetricsForTests`, etc., para testes).
- **Erros tipados** (preferidos sobre `Error`):
  - `SidecarContractError` (sidecar IPC quebrado).
  - `PackagedPathAccessError` (paths fora do escopo namespace).
  - `DaemonDbConfigError` (config SQLite inválida).
  - `StorageError` (projeto storage).
  - `BudgetExceededError` (MCP).
  - `LegacyMigrationError` (migração de dados antigos).
  - `InlineAssetsLimitError`, `EmptyTranscriptError`, `FinalizePackageLockedError`, `FinalizeUpstreamError`, `PreviewHttpError`.
  - `LocalDesignSystemImportError`, `SkillImportError`.
  - `DeployError`, `ResearchError`, `TavilyError`.
  - `ArtifactManifestRequiredError`, `ArtifactManifestInvalidError`, `ArtifactPublicationBlockedError`, `ArtifactRegressionError`.
  - `LiveArtifactRefreshError` (Web).
  - `TranscriptExportLockedError`.
- **SSE failure modes**: child do agente morre → daemon emite `error` SSE + atualiza estado da run. `pendingHostAnswers` órfãos param de fechar stdin — tratado em `turn_end`/`usage` parsing.
- **Updater harness**: `pnpm tools-serve start updater` e `pnpm tools-pack <plat> inspect ...` produzem evidência reprodutível para canais (`tools/pack/AGENTS.md` § Packaged auto-update architecture and harness).
- **Bug acceptance**: para bugs visíveis (UI/UX, animação, race conditions), montagem de buggy-vs-fix em namespaces concorrentes é parte da verificação humana (ver `Bug follow-up workflow` em `AGENTS.md`).

Relacionados: [Arquitetura](./architecture.md), [Security](./security.md), [Testing Strategy](./testing-strategy.md).
