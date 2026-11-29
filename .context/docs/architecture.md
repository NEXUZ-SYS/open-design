---
type: doc
name: architecture
description: System architecture, layers, patterns, and design decisions
category: architecture
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Architecture Notes

Open Design é um monorepo local-first em forma de **trinca daemon + web + desktop**, conectada por contratos compartilhados. O daemon Express/SQLite é a única fonte de verdade do produto (todo `/api/*`, spawn de agentes, skills, design systems, artefatos). A Web Next.js 16 é a UI primária e consome o daemon por HTTP/SSE. A casca Electron descobre a Web via *sidecar IPC* (nunca adivinha portas). O CLI `od` mora dentro do daemon e oferece paridade total: toda capability tem que existir simultaneamente em UI, HTTP e CLI (regra "UI/CLI dual-track" em `AGENTS.md`).

O design existe por três razões: (1) executar localmente para soberania de dados e segredos; (2) embedabilidade — o CLI é o contrato para que agentes externos (hermes-agent, openclaw, bots de Slack/Discord) componham Open Design sem renderizar UI; (3) entrega multi-canal isolada por *namespace*, permitindo `beta`, `nightly`, `preview` e `stable` conviverem na mesma máquina sem se atropelarem.

## System Architecture Overview

Topologia: monólito modular distribuído em sidecars cooperantes na máquina local. Não há orquestrador remoto; o que escala é o número de namespaces concorrentes.

Fluxo típico de uma requisição:

1. **Cliente** — UI Web (`apps/web/src/`) ou CLI `od` (`apps/daemon/src/cli.ts`) — emite uma chamada HTTP/SSE para `/api/...` no daemon. Em dev, `apps/web/next.config.ts` reescreve `/api/*`, `/artifacts/*` e `/frames/*` para `OD_PORT`. Em packaged, a Web fala com o daemon-sidecar via origem HTTP (decisão deliberada — ver `apps/AGENTS.md`).
2. **Daemon** — `apps/daemon/src/server.ts` despacha para o `*-routes.ts` do domínio. Bootstrap-wide (`/api/health`, `/api/version`) fica em `server.ts`; rotas de domínio (chat, runs, plugins, automations, projetos, design systems, registry, artefatos, MCP, research) vivem em arquivos próprios.
3. **Runtime de agente** — quando a rota precisa de um agente, `apps/daemon/src/runtimes/launch.ts` resolve `AgentLaunchResolution`, escolhe o `RuntimeAgentDef` (`apps/daemon/src/runtimes/defs/claude.ts`, etc.), e o daemon spawna o CLI do agente. Para Claude o input é `stream-json` (stdin permanece aberto entre turns para `tool_result` blocks).
4. **Resposta** — eventos chegam ao cliente por SSE (`packages/contracts/src/sse/*`); artefatos persistem em `.od/artifacts/` e streamam via `/artifacts/*`.
5. **Desktop** — quando a casca Electron precisa abrir a Web, consulta status via sidecar IPC (`/tmp/open-design/ipc/<namespace>/<app>.sock`) — nunca adivinha porta.

Pivôs de controle: business logic não enxerga sidecar/control-plane (esse conhecimento fica em `apps/<app>/sidecar/` ou no entry desktop). Stamps de processo têm exatamente cinco campos (`app`, `mode`, `namespace`, `ipc`, `source`). Paths de runtime em packaged são namespace-scoped — porta é detalhe de transporte transitório.

## Architectural Layers

> Use `context({ action: "getMap", section: "all" })` para o resumo gerado de arquitetura e dependências.

- **Apps / Runtimes** — `apps/web` (Next.js + React shell), `apps/daemon` (Express + SQLite + spawn de agentes), `apps/desktop` (Electron host), `apps/packaged` (entry Electron packaged), `apps/landing-page` (site público), `apps/telemetry-worker` (worker opcional).
- **Controllers / HTTP routes** — `apps/daemon/src/*-routes.ts`, `apps/daemon/src/server.ts`. Cada domínio responde a uma família `/api/<domain>/...`.
- **Services** — `apps/daemon/src/routines.ts` (`RoutineService`), `apps/daemon/src/orbit.ts` (`OrbitService`), `apps/daemon/src/live-artifacts/store.ts`, `apps/daemon/src/connectors/*`, `apps/daemon/src/research/*` (`TavilyError`, `ResearchError`).
- **Models / domain** — `apps/daemon/src/runtimes/*`, `apps/daemon/src/live-artifacts/*`, `apps/web/src/types.ts`, `apps/web/src/providers/registry.ts`, `apps/web/src/state/projects.ts`. Schemas declarativos vivem em `design-systems/_schema`, `design-templates/*/schema.ts` e `packages/registry-protocol/src/`.
- **Repositories / storage** — `apps/daemon/src/storage/project-storage.ts` (`LocalProjectStorage`, `S3ProjectStorage`, `StorageError`), `apps/daemon/src/storage/daemon-db.ts` (`DaemonDbConfigError`), `apps/daemon/src/registry/*` (`StaticRegistryBackend`, `GithubRegistryBackend`, `DatabaseRegistryBackend`).
- **Contracts** — `packages/contracts/src/api/*` (DTOs de request/response), `packages/contracts/src/sse/*` (eventos SSE), `packages/contracts/src/analytics/events.ts`, `packages/contracts/src/design-systems/*`. Camada pura — sem Next.js/Express/fs/SQLite/browser/sidecar.
- **Sidecar / platform** — `packages/sidecar-proto` (protocolo de negócio Open Design), `packages/sidecar` (runtime genérico), `packages/platform` (process stamp/command parsing/process search), `packages/host` (bridge Web/Desktop), `packages/plugin-runtime`, `packages/registry-protocol`, `packages/agui-adapter`, `packages/diagnostics`.
- **Tools / control-plane** — `tools/dev` (lifecycle local), `tools/pack` (build/install/start/stop/logs packaged + updater harness), `tools/pr` (PR duty wrapper read-only sobre `gh`), `tools/serve` (fixture services locais).
- **Components (UI)** — `apps/web/src/components/*`, com hotspots: `ProjectView.tsx` (importado por 42 arquivos), `SettingsDialog.tsx` (25), `EntryShell.tsx` (24), `App.tsx` (21), `i18n/index.tsx` (20), `FileViewer.tsx` (19), `ChatComposer.tsx` (17), `ChatPane.tsx` (15), `AssistantMessage.tsx` (15), `HomeView.tsx` (14).
- **Generators / packagers** — `tools/pack/src/mac/*`, `tools/pack/src/win/*`, `scripts/release-*.ts`, `scripts/migrate-to-plugins/*`.
- **Utils** — `apps/daemon/src/runtimes/defs/*`, `apps/web/src/utils/*`, `apps/web/src/lib/*`, `e2e/lib/*`, `tools/dev/src/`, `scripts/*`.
- **E2E** — `e2e/specs/` (core chains gating PR/release), `e2e/tests/` (hotspots locais), `e2e/ui/` (Playwright flat tests), `e2e/lib/` (fixtures, mocks, timeouts, report boundary).

## Detected Design Patterns

| Padrão | Confiança | Localizações | Descrição |
|--------|-----------|--------------|-----------|
| Domain Service | Alta | `RoutineService` (`apps/daemon/src/routines.ts:405`), `OrbitService` (`apps/daemon/src/orbit.ts:451`), `PluginEventBuffer` (`apps/daemon/src/plugins/events.ts:50`), `PendingAuthCache` (`apps/daemon/src/mcp-oauth.ts:456`) | Encapsula regras de domínio do daemon, separando rotas HTTP da lógica de negócio. |
| Registry / Strategy backend | Alta | `apps/daemon/src/registry/static-backend.ts`, `github-backend.ts`, `database-backend.ts` | Backends intercambiáveis para o registry de agentes/plugins; rota escolhe em runtime. |
| Storage adapter | Alta | `LocalProjectStorage` e `S3ProjectStorage` em `apps/daemon/src/storage/project-storage.ts` | Mesma interface, duas implementações; `StorageError` é a borda de erro. |
| Typed error class | Alta | `SidecarContractError`, `SkillImportError`, `DeployError`, `ResearchError`, `TavilyError`, `ArtifactManifestInvalidError`, `BudgetExceededError`, `LegacyMigrationError`, `DaemonDbConfigError` | Erros com identidade de classe e contrato semântico — preferidos sobre `if/throw new Error`. |
| Adapter (plugin runtime) | Alta | `adaptAgentSkill` (`packages/plugin-runtime/src/adapters/agent-skill.ts:36`), `adaptClaudePlugin` (`packages/plugin-runtime/src/adapters/claude-plugin.ts:23`) | Converte definições externas (Claude plugins, agent skills) ao formato do plugin runtime interno. |
| Five-field process stamp | Invariante | `packages/sidecar-proto/src/index.ts`, `packages/platform/src/*` | Stamps de processo de sidecar têm exatamente cinco campos (`app`, `mode`, `namespace`, `ipc`, `source`). |
| Stream-json runtime | Alta | `apps/daemon/src/runtimes/defs/claude.ts`, `apps/daemon/src/runtimes/claude-stream.ts`, `POST /api/runs/:id/tool-result` | Para Claude, stdin permanece aberto para devolver `tool_result` blocks; outros agentes ficam em `'text'`. |
| Renderer registry | Alta | `RendererRegistry` em `apps/web/src/artifacts/renderer-registry.ts:90` | Registra renderers de artefatos no Web e despacha por tipo de conteúdo. |
| Read-only PR control-plane | Alta | `tools/pr/src/` | Wrapper `gh` que classifica/lista/visualiza, nunca aprova/mergeia/comenta. |

## Entry Points

- `od` CLI: [`apps/daemon/src/cli.ts`](../../apps/daemon/src/cli.ts) — subcomandos em `SUBCOMMAND_MAP` (`automation`, `plugin`, `ui`, `project`, `media`, `mcp`, `research`).
- Daemon HTTP/SSE: [`apps/daemon/src/server.ts`](../../apps/daemon/src/server.ts).
- Web shell: [`apps/web/src/App.tsx`](../../apps/web/src/App.tsx), com `apps/web/app/` rotando o App Router.
- Desktop entry: `apps/desktop/` (sidecar IPC discovery).
- Packaged entry: `apps/packaged/src/launch.ts` (`PackagedPathAccessError`).
- Tools: `tools/dev/src/`, `tools/pack/src/`, `tools/pr/src/`, `tools/serve/src/`.

## Public API

| Símbolo | Tipo | Localização |
|---------|------|-------------|
| `RoutineService` | classe | `apps/daemon/src/routines.ts:405` |
| `OrbitService` | classe | `apps/daemon/src/orbit.ts:451` |
| `LocalProjectStorage` | classe | `apps/daemon/src/storage/project-storage.ts:73` |
| `S3ProjectStorage` | classe | `apps/daemon/src/storage/project-storage.ts:202` |
| `RendererRegistry` | classe | `apps/web/src/artifacts/renderer-registry.ts:90` |
| `SidecarContractError` | classe de erro | `packages/sidecar-proto/src/index.ts:126` |
| `ToolTokenRegistry` | classe | `apps/daemon/src/tool-tokens.ts:118` |
| `PluginEventBuffer` | classe | `apps/daemon/src/plugins/events.ts:50` |
| `PendingAuthCache` | classe | `apps/daemon/src/mcp-oauth.ts:456` |
| `acquireLiveArtifactRefreshLock` | função | `apps/daemon/src/live-artifacts/store.ts:778` |
| `AgentsResponse` | type | `packages/contracts/src/api/registry.ts:37` |
| `AgentInfo` | type | `packages/contracts/src/api/registry.ts:6` |
| `AgentLaunchResolution` | type | `apps/daemon/src/runtimes/launch.ts:8` |
| `agentCliEnvForAgent` | função | `apps/daemon/src/app-config.ts:231` |
| `adaptAgentSkill` | função | `packages/plugin-runtime/src/adapters/agent-skill.ts:36` |
| `adaptClaudePlugin` | função | `packages/plugin-runtime/src/adapters/claude-plugin.ts:23` |
| `StaticRegistryBackend` / `GithubRegistryBackend` / `DatabaseRegistryBackend` | classes | `apps/daemon/src/registry/*-backend.ts` |
| `DeployError`, `TavilyError`, `ResearchError`, `BudgetExceededError`, `ArtifactManifestInvalidError` | classes de erro | `apps/daemon/src/{deploy,research,mcp,artifact-create}.ts` |

(Para o inventário completo de ~4.500 exports, consulte `context({ action: "getMap", section: "all" })`.)

## Internal System Boundaries

- **Web ↔ Daemon**: única ponte é HTTP/SSE + DTOs em `packages/contracts`. `apps/web/**` não pode importar `apps/daemon/src/**`. Web fala com daemon apenas via providers (`apps/web/src/providers/daemon.ts`, etc.) — exemplo: `submitChatRunToolResult` posta em `/api/runs/:id/tool-result`.
- **App business ↔ Sidecar**: business code em `apps/<app>/src/` não pode importar pacotes de sidecar nem ramificar em `runtime.mode`/`namespace`/`ipc`/`source`. Esse conhecimento mora em `apps/<app>/sidecar/` ou no entry wrapper de desktop.
- **Contracts purity**: `packages/contracts` é TypeScript puro — sem Next.js, Express, Node fs/process, browser, SQLite, daemon internals, sidecar control-plane.
- **Sidecar proto vs sidecar runtime vs platform**: `sidecar-proto` é o protocolo de negócio Open Design (stamp descriptor, IPC schema, error semantics, default paths); `sidecar` é runtime genérico (bootstrap, IPC transport, paths); `platform` são primitivas OS (stamp serialize, command parse, process match). Toolchain helper em `platform` é a única fonte de verdade para search list, consumido por `apps/daemon/src/agents.ts` e `apps/packaged/src/sidecars.ts`.
- **Tests vs src**: todo teste mora num diretório `tests/` irmão de `src/` (apps, packages, tools). Nada de `*.test.ts(x)` sob `src/`. Playwright UI fica em `e2e/ui/`. Testes que cruzam app/package boundaries vão para `e2e/tests/`.
- **Root commands**: nada de `pnpm dev`, `pnpm dev:all`, `pnpm daemon`, `pnpm preview`, `pnpm start`, `pnpm build`, `pnpm test` na raiz — só `pnpm guard`, `pnpm typecheck`, `pnpm tools-*`.
- **Runtime data paths**: defaults em `<projectRoot>/.tmp/<source>/<namespace>/...`; IPC sockets em `/tmp/open-design/ipc/<namespace>/<app>.sock`. Em packaged, paths são namespace-scoped e independentes de porta.

## External Service Dependencies

- **CLIs de agente** (descoberta local): Claude Code, Cursor, Codex e outros agentes via `apps/daemon/src/runtimes/defs/*` e PATH discovery (`packages/platform`). Auth via `AgentAuthProbeResult` em `apps/daemon/src/runtimes/auth.ts`.
- **MCP** (Model Context Protocol): servers configurados em `apps/daemon/src/mcp-config.ts` (`AcpMcpServer`), com OAuth flow em `apps/daemon/src/mcp-oauth.ts` (`PendingAuthCache`) e budgets em `apps/daemon/src/mcp.ts` (`BudgetExceededError`).
- **Research**: Tavily (`apps/daemon/src/research/tavily.ts`), encapsulado por `TavilyError`/`ResearchError`.
- **Registry / Updater**: GitHub Releases consumido por `GithubRegistryBackend` (`apps/daemon/src/registry/github-backend.ts`); fixtures servidos localmente por `pnpm tools-serve start updater`. Para canais `beta`/`nightly`/`preview`/`stable`, feeds publicam em buckets R2 sob `<channel>/latest`.
- **S3 storage** (opcional): `S3ProjectStorage` para sincronização externa de projetos.
- **Pets / community content**: `scripts/sync-community-pets.ts`, `scripts/bake-community-pets.ts` puxam de pet-share / hatchery.
- **LiteLLM models**: `scripts/sync-litellm-models.ts` atualiza catálogo de modelos.

## Key Decisions & Trade-offs

- **Local-first absoluto**: sem backend SaaS. Toda persistência fica em `.od/` (ou `OD_DATA_DIR` / `OD_MEDIA_CONFIG_DIR`). Trade-off: scaling horizontal é responsabilidade do usuário (sidecars + namespaces) — em troca, soberania de dados e segredos.
- **UI/CLI dual-track obrigatório**: toda capability tem que aterrissar em UI + HTTP + CLI no mesmo PR. Trade-off: três pontos de toque por feature, mas garante embedabilidade por agentes externos e impossibilita drift entre superfícies.
- **Stream-json para Claude, text para o resto**: Claude precisa de stdin aberto para `tool_result` blocks (AskUserQuestion). Trade-off: complexidade em `server.ts` (`run.pendingHostAnswers`, `run.stdinOpen`, ordering de `turn_end` em `claude-stream.ts`), mas habilita o tool-use loop real.
- **Stamp fixo de cinco campos**: previne drift de identidade entre tools/dev, tools/pack, packaged launchers. Trade-off: novos atributos exigem mudança no `sidecar-proto`.
- **Namespace, não porta, identifica runtime**: porta é detalhe de transporte. Permite múltiplos canais concorrentes na mesma máquina. Trade-off: paths sempre passam por namespace; debug exige conhecer `--namespace`.
- **Packaged stable identity per channel**: `Open Design` (stable), `Open Design Beta`, `Open Design Preview` são bundles distintos. Trade-off: três pipelines de release, mas evita um beta DMG mascarado de stable.
- **TypeScript-first**: `.js`/`.mjs`/`.cjs` precisam de razão explícita + allowlist em `scripts/guard.ts`. Trade-off: dependências legadas exigem build steps documentados.
- **Stable depende de nightly, não de preview**: preview é independente. Trade-off: preview pode subir sem bloquear stable; stable não herda riscos de preview.

## Diagrams

```mermaid
flowchart LR
  subgraph Client
    UI[apps/web Next.js + React]
    CLI[od CLI<br/>apps/daemon/src/cli.ts]
  end

  subgraph DaemonProcess["apps/daemon (Express + SQLite)"]
    Routes["*-routes.ts<br/>(/api/...)"]
    Server[server.ts<br/>health/version + dispatch]
    Runtimes[runtimes/launch.ts<br/>+ defs/claude.ts etc.]
    Services[RoutineService / OrbitService<br/>LocalProjectStorage / live-artifacts]
    DB[(.od/app.sqlite<br/>better-sqlite3)]
  end

  subgraph Sidecars
    DesktopShell[apps/desktop<br/>Electron host]
    Packaged[apps/packaged<br/>od:// entry]
    IPC[(POSIX socket<br/>/tmp/open-design/ipc/&lt;ns&gt;/&lt;app&gt;.sock)]
  end

  subgraph AgentCLIs["Local agent CLIs"]
    Claude[Claude Code<br/>stream-json]
    Others[Cursor / Codex / ...<br/>text]
  end

  UI -- HTTP/SSE --> Routes
  CLI -- HTTP --> Routes
  Routes --> Server
  Server --> Services
  Services --> Runtimes
  Runtimes -. spawn .-> Claude
  Runtimes -. spawn .-> Others
  Services --> DB
  Services --> Artifacts[(.od/artifacts/)]
  UI -- /artifacts/* --> Artifacts
  DesktopShell -- IPC status --> IPC
  Packaged --> DesktopShell
  DesktopShell --> UI
```

## Risks & Constraints

- **Node 24 obrigatório** (`engines` em `package.json`); lockfile pinado para `better-sqlite3@11.10.0`, que em Windows compila do source via node-gyp (~2 min).
- **`better-sqlite3` no Windows** exige Visual Studio Build Tools 2022+; sem isso, `pnpm install` falha. Sintoma esperado, não regressão.
- **Sidecar identity drift** é risco real — toda camada de orchestration tem que consumir primitivas de `sidecar-proto`/`sidecar`/`platform`; não construir `--od-stamp-*` à mão.
- **Channel registry namespace** no Windows beta precisa ser o real `release-beta-win`; namespaces locais geram chaves de uninstall paralelas com nome igual.
- **SSE long-running**: runs de agente podem levar minutos; precisa cuidar de heartbeats, retries e mid-turn tool result delivery.
- **Permissões locais**: o daemon manipula CLI de agentes (auth tokens), bancos SQLite, sockets POSIX, e processos filhos — segurança de configuração é responsabilidade do usuário (ver [Security](./security.md)).
- **i18n cobertura**: cada chave adicionada em `apps/web/src/i18n/types.ts` precisa de tradução nas 18 locales (`pnpm i18n:check` / `pnpm i18n:coverage`); ausência derruba `pnpm typecheck`.
- **Pre-existing failures**: ao corrigir bug, sempre faça diff contra `main` antes de declarar "sem regressão" (cf. `Bug follow-up workflow` em `AGENTS.md`).

## Top Directories Snapshot

- `apps/` — 6 runtimes (web, daemon, desktop, packaged, landing-page, telemetry-worker).
- `packages/` — 10 bibliotecas (contracts, host, sidecar-proto, sidecar, platform, plugin-runtime, registry-protocol, agui-adapter, diagnostics, …).
- `tools/` — 4 control-planes (dev, pack, pr, serve).
- `e2e/` — `specs/`, `tests/`, `ui/`, `resources/`, `lib/` + configs Playwright e Vitest.
- `skills/`, `design-systems/`, `design-templates/`, `craft/`, `plugins/`, `prompt-templates/`, `templates/`, `story/` — conteúdo curado consumido pelo daemon.
- `docs/` — especificações, protocolos e roadmap.
- `specs/current/` — roteiros vivos (maintainability, skills-and-design-templates).
- `scripts/` — automações TS de manutenção (guard, i18n-check, sync, seed, release).
- `nix/`, `flake.nix`, `flake.lock`, `deploy/` — entrega Nix e instaladores.
- `.context/` — escopo DevFlow.

## Related Resources

- [Visão Geral do Projeto](./project-overview.md)
- [Data Flow](./data-flow.md)
- [Development Workflow](./development-workflow.md)
- [Security](./security.md)
- [Testing Strategy](./testing-strategy.md)
- [Tooling](./tooling.md)
- `AGENTS.md` (raiz), `apps/AGENTS.md`, `packages/AGENTS.md`, `tools/AGENTS.md`, `e2e/AGENTS.md`
- `docs/spec.md`, `docs/architecture.md`, `docs/skills-protocol.md`, `docs/agent-adapters.md`, `docs/modes.md`
- `tools/pack/AGENTS.md` § Packaged auto-update architecture and harness
