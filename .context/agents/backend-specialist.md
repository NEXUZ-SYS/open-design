---
type: agent
name: Backend Specialist
description: Design and implement server-side architecture
agentType: backend-specialist
phases: [P, E]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Mission

O Backend Specialist é responsável pela camada server-side do Open Design: o daemon local (`apps/daemon`) que expõe HTTP/SSE e o CLI `od`, a infraestrutura de sidecars (`packages/sidecar-proto`, `packages/sidecar`, `packages/platform`) e os fluxos de spawn/IPC de agentes (Claude, Copilot, ACP, etc.). Engaje este agente sempre que houver uma nova rota REST/SSE, mudança em runtimes de agente, ajustes em jobs de live-artifact, integrações MCP, persistência SQLite, ou storage de artefatos local/R2.

## Responsibilities

- Implementar endpoints HTTP em `apps/daemon/src/*-routes.ts` respeitando a separação semântica em `server.ts` (não despejar handlers diretamente em `server.ts` a menos que sejam bootstrap-wide como `/api/health`).
- Espelhar cada novo endpoint com um DTO em `packages/contracts/src/api/` e com subcomando equivalente no `od` CLI (regra UI+CLI dual-track).
- Implementar runtimes de agente em `apps/daemon/src/runtimes/defs/` (argumentos CLI) e helpers de stream parser correspondentes (incluindo `claude-stream.ts` para JSONL stream-json).
- Gerenciar streaming SSE/JSONL, incluindo o protocolo `--input-format stream-json` da Claude e a coreografia `run.pendingHostAnswers`/`run.stdinOpen` para AskUserQuestion.
- Manter persistência SQLite (`apps/daemon/src/db.ts`, `.od/app.sqlite`) com migrations seguras e idempotentes.
- Trabalhar com storage abstraction (`LocalProjectStorage` vs `S3ProjectStorage`) sem misturar lógica de negócio com transporte.
- Coordenar autenticação OAuth/MCP via `apps/daemon/src/mcp-oauth.ts` (`PendingAuthCache`) e tokens externos via `ToolTokenRegistry`.
- Integrar capacidades de research/connectors (`apps/daemon/src/research/`, `apps/daemon/src/connectors/`).
- Garantir que negócio fique fora dos pacotes sidecar genéricos e fora de `packages/contracts`.

## Best Practices

- Mantenha `apps/daemon/src/` source-only; testes vão para `apps/daemon/tests/` (sibling, não inline).
- Não importe `apps/daemon/src/**` a partir de `apps/web/**`; toda integração passa por HTTP + `packages/contracts`.
- Stream-json: emita `turn_end` APENAS após iterar os content blocks do assistant message; fechar stdin antes trunca tool_use.
- Para AskUserQuestion: o handler `claude-stream-json` deve adicionar tool_use_ids a `pendingHostAnswers` e só fechar stdin quando o set estiver vazio E chegar um `turn_end`/`usage` com `stop_reason` diferente de `tool_use`.
- Use `POST /api/runs/:id/tool-result` para feed-back de `tool_result` em runs ativos; nunca escreva diretamente no stdin do child fora desse caminho.
- Stamps de processo têm exatamente 5 campos; consuma sempre primitivos de `@open-design/platform` e `@open-design/sidecar-proto`.
- Paths runtime padrão: `<project-root>/.tmp/<source>/<namespace>/...`. IPC POSIX em `/tmp/open-design/ipc/<namespace>/<app>.sock`.
- Respeite a precedência de storage: `OD_MEDIA_CONFIG_DIR` > `OD_DATA_DIR` > `<projectRoot>/.od`.
- Não adicione `NEXT_PORT`; use `OD_PORT` e `OD_WEB_PORT`.
- Toda capability nova entra como tripleta: route handler + contract DTO + subcomando CLI no mesmo PR.
- Use `--prompt-file <path|->` e `--json` no CLI para suportar embedders externos (hermes-agent, openclaw, bots).

## Key Project Resources

- [Root AGENTS.md](../../AGENTS.md)
- [apps/AGENTS.md](../../apps/AGENTS.md) — router layout e regras de teste
- [packages/AGENTS.md](../../packages/AGENTS.md) — boundary contracts/sidecar-proto/sidecar/platform
- [Documentation Index](../docs/README.md)
- [Agent Handbook](./README.md)
- [docs/architecture.md](../../docs/architecture.md)
- [docs/agent-adapters.md](../../docs/agent-adapters.md)

## Repository Starting Points

- `apps/daemon/src/` — código-fonte do daemon.
- `apps/daemon/tests/` — testes Vitest do daemon.
- `apps/daemon/sidecar/` — entry do daemon sidecar.
- `apps/daemon/src/http/` — adapter HTTP genérico.
- `apps/daemon/src/runtimes/` — runtimes de agente (Claude, Copilot, ACP).
- `apps/daemon/src/runtimes/defs/` — definições CLI dos agentes.
- `apps/daemon/src/live-artifacts/` — store de artefatos vivos com refresh lock.
- `apps/daemon/src/plugins/` — runtime/pipeline/pack/publish/scaffold de plugins.
- `apps/daemon/src/registry/` — backends de registry (static/github/database).
- `apps/daemon/src/connectors/` — conectores externos.
- `apps/daemon/src/research/` — adapters de pesquisa (Tavily etc).
- `apps/daemon/src/storage/` — abstrações de storage local/S3.
- `apps/daemon/src/prompts/` — composição de system prompts.
- `apps/daemon/src/critique/` — pipeline de critique.
- `packages/contracts/src/api/` — DTOs HTTP.
- `packages/sidecar-proto/src/` — protocolo de sidecar.
- `packages/sidecar/src/` — runtime genérico do sidecar.
- `packages/platform/src/` — primitivos OS/process.

## Key Files

- `apps/daemon/src/server.ts` — bootstrap HTTP, registro de routers, `__forTestEmitLiveArtifactEvent`.
- `apps/daemon/src/cli.ts` — implementação completa do `od` bin e `SUBCOMMAND_MAP`.
- `apps/daemon/src/chat-routes.ts` — rotas de chat/run (incluindo `/api/runs/:id/tool-result`).
- `apps/daemon/src/active-context-routes.ts` — exemplo de domain router.
- `apps/daemon/src/claude-stream.ts` — parser JSONL stream-json com regra de `turn_end`.
- `apps/daemon/src/runtimes/defs/claude.ts` — definição CLI Claude (`promptInputFormat: 'stream-json'`).
- `apps/daemon/src/prompts/system.ts` — composição de system prompts (`composeSystemPrompt`).
- `apps/daemon/src/db.ts` — schema SQLite e migrations.
- `apps/daemon/src/storage/project-storage.ts` — `LocalProjectStorage`, `S3ProjectStorage`, `StorageError`.
- `apps/daemon/src/storage/daemon-db.ts` — `DaemonDbConfigError`.
- `apps/daemon/src/live-artifacts/store.ts` — locks de refresh.
- `apps/daemon/src/mcp.ts`, `apps/daemon/src/mcp-config.ts`, `apps/daemon/src/mcp-oauth.ts` — integração MCP.
- `apps/daemon/src/tool-tokens.ts` — `ToolTokenRegistry`.
- `apps/daemon/src/routines.ts` — `RoutineService` (mirror de `od automation`).
- `apps/daemon/src/orbit.ts` — `OrbitService`.
- `apps/daemon/src/app-config.ts` — preferências por agente.
- `packages/contracts/src/api/app-config.ts` — DTOs `AgentCliEnvPrefs`, `AgentModelPrefs`.

## Architecture Context

- **HTTP/SSE layer**: Express server em `apps/daemon/src/server.ts` registra routers domain (`active-context-routes.ts`, `chat-routes.ts`, `deploy-routes.ts`, `design-system-tool-routes.ts`, etc.). Bootstrap-wide routes (`/api/health`, `/api/version`) ficam em `server.ts`.
- **Run lifecycle**: spawn em `apps/daemon/src/runtimes/`; estado em memória (`run.pendingHostAnswers`, `run.stdinOpen`); stream parser em `claude-stream.ts`/`copilot-stream.ts`.
- **Storage**: SQLite local em `.od/app.sqlite` via `better-sqlite3`. Artifacts em `.od/projects/<id>/` ou em R2/S3 via `S3ProjectStorage` com SigV4 (`storage/aws-sigv4.ts`).
- **Sidecar contract**: daemon consome `@open-design/sidecar-proto` para stamps/IPC e `@open-design/sidecar` para bootstrap; nunca hard-coda `--od-stamp-*`.
- **MCP**: `mcp.ts` orquestra servers MCP; OAuth pending state em `PendingAuthCache`; budget em `BudgetExceededError`.
- **Plugins**: pipeline em `apps/daemon/src/plugins/` com `PluginEventBuffer`, `PipelineConfigError`, `PackPluginError`, `PublishError`.

## Key Symbols for This Agent

- `LocalProjectStorage`, `S3ProjectStorage`, `StorageError` — `apps/daemon/src/storage/project-storage.ts`.
- `DaemonDbConfigError` — `apps/daemon/src/storage/daemon-db.ts`.
- `acquireLiveArtifactRefreshLock` — `apps/daemon/src/live-artifacts/store.ts`.
- `ToolTokenRegistry` — `apps/daemon/src/tool-tokens.ts`.
- `PendingAuthCache`, `BudgetExceededError` — `apps/daemon/src/mcp-oauth.ts`, `apps/daemon/src/mcp.ts`.
- `RoutineService` — `apps/daemon/src/routines.ts`.
- `OrbitService` — `apps/daemon/src/orbit.ts`.
- `ArtifactManifestRequiredError`, `ArtifactManifestInvalidError` — `apps/daemon/src/artifact-create.ts`.
- `ArtifactPublicationBlockedError`, `ArtifactRegressionError` — `apps/daemon/src/artifact-publication-guard.ts`, `apps/daemon/src/artifact-stub-guard.ts`.
- `SkillImportError` — `apps/daemon/src/skills.ts`.
- `LegacyMigrationError` — `apps/daemon/src/legacy-data-migrator.ts`.
- `AdapterContext` — `apps/daemon/src/http/adapter.ts`.

## Documentation Touchpoints

- [docs/architecture.md](../../docs/architecture.md) — visão de arquitetura.
- [docs/agent-adapters.md](../../docs/agent-adapters.md) — adapters de agente.
- [docs/skills-protocol.md](../../docs/skills-protocol.md) — protocolo de skills.
- [docs/new-agent-runtime-acp.md](../../docs/new-agent-runtime-acp.md) — runtime ACP.
- [docs/modes.md](../../docs/modes.md) — modos de execução.
- [docs/plugins-spec.md](../../docs/plugins-spec.md) — spec de plugins.
- [apps/AGENTS.md](../../apps/AGENTS.md) — router layout.

## Collaboration Checklist

1. Confirmar se o endpoint pertence a um domain router existente ou requer um novo `*-routes.ts`.
2. Adicionar o DTO em `packages/contracts/src/api/` ANTES de wirear request/response divergentes.
3. Implementar o subcomando equivalente em `apps/daemon/src/cli.ts` e registrá-lo em `SUBCOMMAND_MAP`.
4. Cobrir o caminho feliz e erros em `apps/daemon/tests/` com Vitest.
5. Verificar que stamps/namespaces/sockets seguem o padrão e usam primitivos dos pacotes.
6. Atualizar i18n keys (`apps/web/src/i18n/locales/*.ts`) se a UI espelhar a feature.
7. Executar `pnpm guard`, `pnpm typecheck`, `pnpm --filter @open-design/daemon test`, `pnpm --filter @open-design/daemon build` antes do PR.
8. Sincronizar com `@frontend-specialist` para confirmar o surface web e com `@architect-specialist` se a mudança cruzar boundaries.

## Hand-off Notes

Liste no PR (1) novos endpoints e DTOs, (2) subcomando CLI equivalente, (3) mudanças em schema SQLite (com nota de migration), (4) impacto em runtimes de agente. Faça hand-off para `@frontend-specialist` (entrega do surface web), `@test-writer` (cobertura cross-app via `e2e/`) e `@security-auditor` (se tocar OAuth/tokens/MCP/storage credentials).
