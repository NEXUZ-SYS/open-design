---
type: doc
name: glossary
description: Project terminology, type definitions, domain entities, and business rules
category: glossary
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Glossary & Domain Concepts

Open Design tem vocabulário próprio acoplado ao modelo local-first, ao protocolo de sidecar, à dual-track UI/CLI e aos canais de release. Esta página é a fonte canônica para esses termos — quando um conceito aparecer em PR review, em ADR ou em código, este glossário tem precedência sobre interpretação ad-hoc.

## Type Definitions

Tipos compartilhados mais usados (busque o inventário completo via `context({ action: "getMap", section: "all" })`):

- [`AgentInfo`](../../packages/contracts/src/api/registry.ts) — `packages/contracts/src/api/registry.ts:6`
- [`AgentsResponse`](../../packages/contracts/src/api/registry.ts) — `packages/contracts/src/api/registry.ts:37`
- [`AgentModelOption`](../../packages/contracts/src/api/registry.ts) — `packages/contracts/src/api/registry.ts:1`
- [`AgentModelPrefs`](../../packages/contracts/src/api/app-config.ts) — `packages/contracts/src/api/app-config.ts:1`
- [`AgentCliEnvPrefs`](../../packages/contracts/src/api/app-config.ts) — `packages/contracts/src/api/app-config.ts:6`
- [`AgentTestRequest`](../../packages/contracts/src/api/connectionTest.ts) — `packages/contracts/src/api/connectionTest.ts:153`
- [`AgentLaunchResolution`](../../apps/daemon/src/runtimes/launch.ts) — `apps/daemon/src/runtimes/launch.ts:8`
- [`AgentEvent`](../../apps/web/src/types.ts) — `apps/web/src/types.ts:376`
- [`AgentModelOption`](../../apps/web/src/types.ts) — `apps/web/src/types.ts:417` (versão Web do shape)
- [`AgentCliEnvConfig`](../../apps/web/src/types.ts) — `apps/web/src/types.ts:197`
- [`AgentModelChoice`](../../apps/web/src/types.ts) — `apps/web/src/types.ts:196`
- [`AgentRefreshOptions`](../../apps/web/src/components/SettingsDialog.tsx) — `apps/web/src/components/SettingsDialog.tsx:185`
- [`AdapterContext`](../../apps/daemon/src/http/adapter.ts) — `apps/daemon/src/http/adapter.ts:8`
- [`AcpMcpServerInput`](../../apps/daemon/src/acp.ts) — `apps/daemon/src/acp.ts:27`
- [`AcquireLiveArtifactRefreshLockOptions`](../../apps/daemon/src/live-artifacts/store.ts) — `apps/daemon/src/live-artifacts/store.ts:125`
- [`StableNightlyValidation`](../../scripts/release-stable.ts) — `scripts/release-stable.ts:39`
- [`ParsedStableVersion`](../../scripts/release-stable.ts) — `scripts/release-stable.ts:24`
- [`ParsedNightlyVersion`](../../scripts/release-stable.ts) — `scripts/release-stable.ts:29`
- [`ParsedPreviewVersion`](../../scripts/release-preview.ts) — `scripts/release-preview.ts:20`
- [`ParsedBetaVersion`](../../scripts/release-beta.ts) — `scripts/release-beta.ts:19`
- [`GuardCheck`](../../scripts/guard.ts) — `scripts/guard.ts:26`

## Enumerations

O monorepo evita `enum` TS clássico em favor de uniões literais. Os mais relevantes (também usados por scripts de release):

- [`ReleaseChannel`](../../scripts/release-stable.ts) — `scripts/release-stable.ts:15`. Tipo união cobrindo `'beta' | 'nightly' | 'preview' | 'stable'`.
- [`SeedKind`](../../scripts/seed-test-projects.ts) — `scripts/seed-test-projects.ts:42`.
- [`SeedSourceKind`](../../scripts/seed-test-projects.ts) — `scripts/seed-test-projects.ts:43`.
- [`SeedMode`](../../scripts/seed-test-projects.ts) — `scripts/seed-test-projects.ts:44`.
- [`Mode`](../../scripts/seed-curated-design-skills.ts) — `scripts/seed-curated-design-skills.ts:26`.
- [`IssueStateFlag`](../../scripts/notebooklm-export-github.ts) — `scripts/notebooklm-export-github.ts:27`.
- [`PrStateFlag`](../../scripts/notebooklm-export-github.ts) — `scripts/notebooklm-export-github.ts:28`.
- [`AgentLaunchKind`](../../apps/daemon/src/runtimes/launch.ts) — `apps/daemon/src/runtimes/launch.ts:6`.
- `promptInputFormat` em `RuntimeAgentDef` — `'text' | 'stream-json'`, definido em `apps/daemon/src/runtimes/defs/claude.ts` e demais runtime defs.

## Core Terms

- **Open Design** — produto local-first descrito em `package.json#description`: detecta o CLI de agente instalado, roda design skills + design systems, transmite artefatos para um preview sandboxed.
- **`od` CLI** — binário declarado em `package.json#bin` apontando para `./apps/daemon/dist/cli.js`. Implementação em `apps/daemon/src/cli.ts`. Subcomandos via `SUBCOMMAND_MAP`. É o **contrato de embedabilidade**: agentes externos compõem Open Design por `od ...`, não pela UI.
- **Daemon** — `apps/daemon`, processo Express + SQLite local que possui `/api/*`, spawn de agentes, skills, design systems, artefatos e serving estático.
- **Web runtime** — `apps/web`, Next.js 16 App Router + React 18. UI primária. Em dev, `apps/web/next.config.ts` reescreve `/api/*`, `/artifacts/*`, `/frames/*` para `OD_PORT`.
- **Desktop shell** — `apps/desktop`, casca Electron que descobre a URL Web via sidecar IPC (nunca adivinha porta).
- **Packaged runtime** — `apps/packaged`, entry Electron empacotado; inicia sidecars do daemon/web e registra `od://`.
- **Sidecar** — processo filho do app empacotado (daemon-sidecar, web-sidecar) com runtime genérico em `packages/sidecar` e protocolo de negócio em `packages/sidecar-proto`.
- **Sidecar IPC** — POSIX socket em `/tmp/open-design/ipc/<namespace>/<app>.sock`. Schema em `packages/sidecar-proto`. Transport em `packages/sidecar`.
- **Stamp** — descritor de identidade do processo sidecar. Tem exatamente cinco campos: `app`, `mode`, `namespace`, `ipc`, `source`. Não construa `--od-stamp-*` à mão; consuma primitivas de `sidecar-proto`/`platform`.
- **Namespace** — chave que separa instâncias concorrentes do produto na mesma máquina (e.g. `release-beta-win`, `dev-default`, namespaces de Playwright). Paths de runtime são namespace-scoped. Identidade de canal é namespace-distinct.
- **Source** — origem do processo (e.g. `tools-dev`, `tools-pack`, `packaged`).
- **App** — identificador do app sidecar (`daemon`, `web`).
- **Mode** — modo de execução (e.g. `dev`, `packaged`).
- **Channel** — canal de release. Quatro: **`beta`** (R&D diário; identidade `Open Design Beta`), **`nightly`** (validação interna; gate de stable), **`preview`** (early-access independente com rigor stable; identidade `Open Design Preview`; versões `X.Y.Z-preview.N`; publica em R2 `preview/` e feeds `preview/latest`), **`stable`** (entrega formal; identidade `Open Design`; depende apenas de nightly).
- **R2 channel** — bucket Cloudflare onde artefatos de updater por canal são publicados.
- **Updater harness** — `tools/pack` + `tools/serve start updater` reproduzem updater flow localmente. Windows beta validation precisa do namespace real `release-beta-win` — namespaces beta-like locais criam chaves de uninstall paralelas.
- **Skill** (design skill) — bloco funcional que o agente invoca em mid-task. Vive em `skills/`. Pode declarar `od.craft.requires`. Veja `skills/AGENTS.md` e `docs/skills-protocol.md`.
- **Design system** — `DESIGN.md` por marca em `design-systems/`. Schema em `design-systems/_schema`.
- **Design template** — catálogo de renderização em `design-templates/` (decks, prototypes, image/video/audio templates). Veja `design-templates/AGENTS.md` e `specs/current/skills-and-design-templates.md`.
- **Craft** — regras universais brand-agnostic em `craft/` que uma skill opt-in via `od.craft.requires`.
- **Artifact** — saída renderizada (deck, HTML preview, image, video, audio) persistida em `.od/artifacts/` e servida via `/artifacts/*`. Refresh coordenado por `acquireLiveArtifactRefreshLock`.
- **Frame** — recurso de fonte de design template (em `apps/web/...` ou `frames/`) usado para rendering iframe-based.
- **`.od/`** — diretório default de runtime do daemon: `app.sqlite`, `projects/<id>/`, `artifacts/`, `media-config.json`. Override por `OD_DATA_DIR` / `OD_MEDIA_CONFIG_DIR`.
- **`.tmp/`** — scratch de tools-dev/tools-pack: `<projectRoot>/.tmp/<source>/<namespace>/...`. Gitignored.
- **Run** — execução stateful de um agente contra um projeto. Identificada por `runId`; estado em SQLite + SSE pipe.
- **Tool result** — resposta a uma `tool_use` emitida pelo agente; postada em `POST /api/runs/:id/tool-result` com `{ toolUseId, content, isError? }`. Web caller: `submitChatRunToolResult` em `apps/web/src/providers/daemon.ts`.
- **AskUserQuestion** — tool especial do Claude para 2–4 escolhas finitas. UI: `AskUserQuestionCard` em `apps/web/src/components/ToolCard.tsx`.
- **TodoWrite** — tool de pin de tarefas; snapshot único renderizado em `PinnedTodoSlot` (`apps/web/src/components/ChatPane.tsx`) lido por `latestTodoWriteInputFromMessages` (`apps/web/src/runtime/todos.ts`).
- **Stream-json** — `promptInputFormat` do Claude. Mantém stdin aberto entre turns; `apps/daemon/src/server.ts` rastreia `run.pendingHostAnswers` e `run.stdinOpen` para fechar só quando seguro.
- **Plugin runtime** — `packages/plugin-runtime`. Adapta agent skills e Claude plugins ao formato interno (`adaptAgentSkill`, `adaptClaudePlugin`).
- **Marketplace** — fonte externa de plugins; `addMarketplace` em `apps/daemon/src/plugins/marketplaces.ts`.
- **Registry** — catálogo de agentes e plugins. Três backends: `StaticRegistryBackend`, `GithubRegistryBackend`, `DatabaseRegistryBackend` em `apps/daemon/src/registry/`.
- **Critique** — sistema de avaliação automatizada de outputs em `apps/daemon/src/critique/`. Métricas em `apps/daemon/src/metrics/`.
- **Orbit** — modo de execução orquestrado por `OrbitService` (`apps/daemon/src/orbit.ts`).
- **Pet** — community content em `scripts/sync-community-pets.ts`, renderizado em `apps/web/src/components/pet/`.
- **Theater** — componente Web de display em `apps/web/src/components/Theater/`.
- **PR-duty** — fluxo maintainer de triagem de PRs via `pnpm tools-pr` (read-only sobre `gh`).
- **Review lane** — bucket de review derivado pelo `tools-pr` (default code/tests, contract, design-system, skill, craft).
- **Forbidden surface** — flag emitida por `tools-pr` quando PR toca área proibida (e.g. ressuscitar `apps/nextjs`).
- **DevFlow** — workflow PREVC instalado neste repositório (.context/). Persiste planos e estado sob `.context/harness/`.
- **Harness** — diretório `.context/harness/` com `policy.json`, `sensors.json` e workflows. Sensors aqui descrevem checks que um agente automático pode rodar.

## Acronyms & Abbreviations

- **OD** — Open Design (prefixo de env vars: `OD_PORT`, `OD_DATA_DIR`, `OD_RESOURCE_ROOT`, `OD_WEB_PORT`).
- **ACP** — Agent Coordination Protocol (vide `apps/daemon/src/acp.ts`).
- **MCP** — Model Context Protocol. Servers configurados em `apps/daemon/src/mcp-config.ts`; OAuth flow em `apps/daemon/src/mcp-oauth.ts`.
- **SSE** — Server-Sent Events. Schema unions em `packages/contracts/src/sse/`.
- **DTO** — Data Transfer Object. DTOs Web/Daemon compartilhados em `packages/contracts/src/api/`.
- **IPC** — Inter-Process Communication via POSIX sockets do sidecar.
- **NSIS** — installer Windows; `pnpm tools-pack win build --to nsis`.
- **AppImage** — installer Linux; `pnpm tools-pack linux build --to appimage`.
- **DMG** — installer macOS; `pnpm tools-pack mac build --to all`.
- **R2** — Cloudflare R2 storage onde feeds de updater são publicados.
- **ADR** — Architecture Decision Record (organização em `docs/` quando aplicável).
- **PREVC** — Planning / Review / Execution / Validation / Confirmation; workflow DevFlow ativo no repo.
- **OWASP** — base de classificação para security-review.
- **CSP** — Content Security Policy (relevante em packaged preview).
- **TUI** — Terminal UI (terminologia em algumas skills).

## Personas / Actors

- **Designer / Product Builder** — usuário primário; cria projetos, escolhe design systems e templates, conversa com o agente via chat UI e recebe artefatos renderizados. Pain: cliente local sem dependência SaaS, soberania de design assets.
- **External agent integrator** — desenvolvedor que compõe Open Design dentro de outro agente (hermes-agent, openclaw, bot Slack/Discord). Interface: `od` CLI com `--json` e `--prompt-file`. Pain: precisa de contract embedável, não de UI.
- **Maintainer** — revisor de PR, gatekeeper de release. Ferramenta: `pnpm tools-pr` + `gh`. Pain: triagem rápida da fila aberta sem perder forbidden-surfaces.
- **Release engineer** — opera canais beta/nightly/preview/stable. Ferramentas: `pnpm tools-pack`, `pnpm tools-serve start updater`, scripts em `scripts/release-*.ts`. Pain: identidades de canal não pode driftar; nightly bloqueia stable mas preview não.
- **Plugin / skill author** — autor de extensões em `skills/`, `design-templates/`, `design-systems/`, `craft/`. Pain: lane específica de review com checklists próprios.
- **AI Coding agent (Claude Code, etc.)** — consumidor dos prompts compostos em `apps/daemon/src/prompts/system.ts`. Pain: respeitar `AskUserQuestion` tool semantics; não duplicar markdown depois de tool calls.

## Domain Rules & Invariants

- **UI/CLI dual-track**: toda capability user-facing existe em UI **e** em `od`. PR sem CLI (ou sem UI) é regressão.
- **HTTP é única ponte**: ambas as superfícies batem em `/api/*` do daemon. Sem shapes divergentes; DTOs em `packages/contracts`.
- **CLI deve aceitar `--json`** para output machine-readable e `--prompt-file <path|->` para prompts longos.
- **Adicionar capability é fechar 3 pontos no mesmo PR**: HTTP route em `apps/daemon/src/*-routes.ts` (com type em `packages/contracts/src/api/`), surface UI em `apps/web/src/`, subcomando em `apps/daemon/src/cli.ts` registrado via `SUBCOMMAND_MAP`.
- **Commits sem `Co-authored-by`** — política de commit do repo.
- **Stamp tem 5 campos exatos** — `app`, `mode`, `namespace`, `ipc`, `source`. Adicionar campo exige mudança em `sidecar-proto`.
- **Paths runtime são namespace-scoped** — porta é detalhe de transporte transitório.
- **Tests sob `tests/`**, irmão de `src/`. Sem `*.test.ts(x)` em `src/`. Playwright UI em `e2e/ui/`.
- **`apps/web/**` não importa `apps/daemon/src/**`** — boundary forte.
- **`packages/contracts` é pure TypeScript** — sem Next.js, Express, fs, browser, SQLite, sidecar control-plane.
- **TypeScript-first** — `.js`/`.mjs`/`.cjs` exigem razão explícita + allowlist em `scripts/guard.ts`.
- **i18n: toda chave em `apps/web/src/i18n/types.ts` tem que estar nas 18 locales** (`ar`, `de`, `en`, `es-ES`, `fa`, `fr`, `hu`, `id`, `ja`, `ko`, `pl`, `pt-BR`, `ru`, `th`, `tr`, `uk`, `zh-CN`, `zh-TW`). Ausência derruba typecheck.
- **Channels**: stable depende de nightly. Preview é independente, NÃO bloqueia stable. Beta é R&D, NÃO está no gate de stable. Identidades de app empacotado são distintas por canal.
- **Sem aliases root** — sem `pnpm dev`/`start`/`daemon`/`preview`/`build`/`test` na raiz.
- **Animação**: easing default `cubic-bezier(0.23, 1, 0.32, 1)`. Sem `ease-in` em UI. Sem `transform: scale(0)`. Accordion via `grid-template-rows: 0fr → 1fr`.

Relacionados: [Visão Geral do Projeto](./project-overview.md), [Arquitetura](./architecture.md), [Security](./security.md).
