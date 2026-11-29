---
type: doc
name: project-overview
description: High-level overview of the project, its purpose, and key components
category: overview
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Project Overview

O Open Design é um produto de design local-first dirigido por IA. Ele detecta o CLI de agente de código instalado na máquina do usuário (Claude Code, Cursor, Codex, etc.), executa *design skills* combinados com *design systems* e *design templates*, e transmite os artefatos gerados (decks, protótipos, imagens, vídeos, áudio) para um preview sandboxed. O usuário fica no controle: tudo roda localmente através do daemon `od`, com a UI Web e a casca Electron consumindo a mesma API HTTP.

A proposta de valor: oferecer a designers, product builders e agentes externos uma plataforma única — UI Web ou CLI — para orquestrar agentes de IA contra um catálogo curado de skills, design systems e templates, sem depender de SaaS, mantendo dados, segredos e renders na máquina local.

## Codebase Reference

> **Semantic Snapshot**: use `context({ action: "getMap", section: "all" })` para o snapshot gerado de stack, camadas de arquitetura, arquivos-chave e hotspots de dependência. Este overview foca em estrutura e intenção; o snapshot cobre o inventário.

## Quick Facts

- Root: `/home/walterfrey/Documentos/code/open-design`
- Linguagem primária: TypeScript (Node `~24`, `pnpm@10.33.2`)
- Linguagens secundárias: JavaScript (apenas em saídas geradas, vendored e allowlist de `scripts/guard.ts`), Python (em `design-templates/last30days/scripts/`)
- Entrypoint do produto: `od` CLI (binário em `./apps/daemon/dist/cli.js`, declarado em `package.json#bin`)
- Lifecycle local: `pnpm tools-dev` (não use `pnpm dev`, `pnpm start`, `pnpm daemon` — não existem)
- Pacote-raiz: `open-design@0.7.0` (workspace privado, monorepo pnpm)
- Workspaces: `apps/*`, `packages/*`, `tools/*`, `e2e` (definidos em `pnpm-workspace.yaml`)
- Semantic snapshot: `context({ action: "getMap", section: "all" })`

## Entry Points

- `apps/daemon/src/cli.ts` — implementação do binário `od` (subcomandos `od automation`, `od plugin`, `od ui`, `od project`, `od media`, `od mcp`, `od research`, registrados em `SUBCOMMAND_MAP`).
- `apps/daemon/src/server.ts` — servidor Express + SSE; donos do bootstrap (`/api/health`, `/api/version`) e do roteamento dos demais domínios.
- `apps/web/src/App.tsx` — shell client React 18 da Web runtime (Next.js 16 App Router em `apps/web/app/`).
- `apps/desktop/` — entrypoint Electron; descobre a URL Web via sidecar IPC e abre a casca desktop.
- `apps/packaged/` — entry Electron empacotado; inicia sidecars do daemon/Web e registra o protocolo `od://`.
- `apps/landing-page/` — Next.js separado para o site público (blog, plugins, share pages).
- `tools/dev/src/`, `tools/pack/src/`, `tools/pr/src/`, `tools/serve/src/` — entrypoints dos bins `tools-dev`, `tools-pack`, `tools-pr`, `tools-serve`.

## Key Exports

Superfícies públicas mais relevantes (busque o inventário completo via `context getMap`):

- `RoutineService` em `apps/daemon/src/routines.ts:405` — serviço de automações que serve `/api/routines` e a aba Automations.
- `OrbitService` em `apps/daemon/src/orbit.ts:451` — orquestra runs do modo Orbit.
- `LocalProjectStorage` / `S3ProjectStorage` em `apps/daemon/src/storage/project-storage.ts` — backends de persistência de projetos.
- `SidecarContractError` em `packages/sidecar-proto/src/index.ts:126` — erro contratual do protocolo de sidecar.
- `ToolTokenRegistry` em `apps/daemon/src/tool-tokens.ts:118` — gerência de tokens de tool calls.
- `RendererRegistry` em `apps/web/src/artifacts/renderer-registry.ts:90` — registry de renderers de artefatos no Web.
- DTOs compartilhados Web/Daemon: `packages/contracts/src/api/*` (`AgentInfo`, `AgentsResponse`, `AgentModelOption`, `AgentTestRequest`, etc.).
- Bordas de runtime de agente: `apps/daemon/src/runtimes/defs/*` (`claude.ts`, etc.) e `apps/daemon/src/runtimes/launch.ts`.

## File Structure & Code Organization

- `apps/` — runtimes de produto (ver `apps/AGENTS.md`).
  - `apps/web` — Next.js 16 App Router + React 18; UI principal e preview de artefatos.
  - `apps/daemon` — daemon Express/SQLite local; dono de `/api/*`, spawn de agentes, skills, design systems, artefatos.
  - `apps/desktop` — casca Electron; descobre a Web por sidecar IPC.
  - `apps/packaged` — entry empacotado; sidecars + protocolo `od://`.
  - `apps/landing-page` — site público.
  - `apps/telemetry-worker` — worker de telemetria opcional.
- `packages/` — bibliotecas compartilhadas (ver `packages/AGENTS.md`).
  - `packages/contracts` — DTOs Web/Daemon puros em TypeScript (sem Express, sem fs/process, sem SQLite).
  - `packages/host` — contrato de host Web/Desktop (`window.__od__`).
  - `packages/sidecar-proto` — protocolo de negócio do sidecar (constantes app/mode/source, stamp, IPC schema).
  - `packages/sidecar` — runtime genérico de sidecar (bootstrap, IPC, paths).
  - `packages/platform` — primitivas de processo OS (stamp serialize, command parsing).
  - `packages/plugin-runtime`, `packages/registry-protocol`, `packages/agui-adapter`, `packages/diagnostics` — utilidades de plugin/registry/adapter.
- `tools/` — control-planes (ver `tools/AGENTS.md`).
  - `tools/dev` — lifecycle local (`pnpm tools-dev`).
  - `tools/pack` — build/install/start/stop/logs de pacotes (`pnpm tools-pack`).
  - `tools/pr` — PR duty (`pnpm tools-pr`), wrapper de `gh` somente-leitura.
  - `tools/serve` — fixture services (`pnpm tools-serve start updater`).
- `e2e/` — smoke tests e Playwright UI (ver `e2e/AGENTS.md`).
- `skills/` — design skills que o agente invoca em mid-task (ver `skills/AGENTS.md`).
- `design-systems/` — `DESIGN.md` por marca.
- `design-templates/` — catálogo de renderização (decks, protótipos, image/video/audio templates).
- `craft/` — regras brand-agnostic que skills declaram via `od.craft.requires`.
- `plugins/`, `prompt-templates/`, `templates/`, `story/` — conteúdo curado.
- `docs/` — `spec.md`, `architecture.md`, `skills-protocol.md`, `agent-adapters.md`, `modes.md`, `roadmap.md`, `code-review-guidelines.md`.
- `specs/current/` — roteiro vivo (`maintainability-roadmap.md`, `skills-and-design-templates.md`).
- `scripts/` — automações TypeScript de manutenção (guard, i18n-check, sync, seed, release).
- `nix/`, `flake.nix`, `flake.lock` — entrega via Nix (Home Manager / NixOS).
- `deploy/` — instaladores e harness de instalação.
- `.context/` — escopo DevFlow (este diretório), agents/skills/docs.

## Technology Stack Summary

Runtime e linguagens: Node `~24` (engines pinado em `package.json`), TypeScript 5.9.3 como linguagem-primeira em todo entrypoint, módulo, script, teste, reporter e config. JavaScript (`.js`/`.mjs`/`.cjs`) só é tolerado em saída gerada, dependências vendored, build de compatibilidade explícito e allowlist de `scripts/guard.ts`.

Pacote: pnpm 10.33.2 via Corepack. Lockfile único na raiz (`pnpm-lock.yaml`), overrides de versão centralizados em `pnpm-workspace.yaml` e `package.json#pnpm.overrides` (ex.: `hono@4.12.19`, `protobufjs@8.4.0`, `yaml@2.9.0`). Dependências nativas controladas via `onlyBuiltDependencies` (`better-sqlite3`, `electron`, `esbuild`, `sharp`, `protobufjs`, `core-js`, `electron-winstaller`).

Build/lint/format: `tsx` (4.22.3) para executar scripts TS; `pnpm guard` consolida invariantes do repositório (style policy, dependency spec, allowlist JS); `pnpm typecheck` roda `pnpm -r --workspace-concurrency=4 --if-present run typecheck` mais `tsc` dos scripts.

## Core Framework Stack

- **Backend / daemon**: Express + SQLite (`better-sqlite3@11.10.0`); rotas SSE e REST em `apps/daemon/src/*-routes.ts`; sidecar IPC sobre POSIX sockets em `/tmp/open-design/ipc/<namespace>/<app>.sock`; storage padrão em `<projectRoot>/.od/` (SQLite em `.od/app.sqlite`, projetos em `.od/projects/<id>/`, artefatos em `.od/artifacts/`, credenciais em `.od/media-config.json`).
- **Frontend / web runtime**: Next.js 16 App Router em `apps/web/app/` + React 18 (`apps/web/src/App.tsx` como shell client). Em desenvolvimento, `apps/web/next.config.ts` reescreve `/api/*`, `/artifacts/*` e `/frames/*` para `OD_PORT`.
- **Desktop**: Electron — `apps/desktop` é a casca, `apps/packaged` é o entry empacotado que registra `od://`.
- **Sidecar / IPC**: split em `packages/sidecar-proto` (protocolo de negócio Open Design), `packages/sidecar` (runtime genérico) e `packages/platform` (primitivas OS). Stamps de processo de sidecar têm exatamente cinco campos: `app`, `mode`, `namespace`, `ipc`, `source`.
- **Contratos**: `packages/contracts` é TypeScript puro; nenhuma dependência de Next.js, Express, fs/process, browser, SQLite ou sidecar control-plane.

## UI & Interaction Libraries

- React 18 + Next.js 16 App Router para o runtime Web.
- i18n próprio em `apps/web/src/i18n/`: `types.ts` é o `Dict` tipado; cada chave precisa estar definida em todas as 18 locales (`ar`, `de`, `en`, `es-ES`, `fa`, `fr`, `hu`, `id`, `ja`, `ko`, `pl`, `pt-BR`, `ru`, `th`, `tr`, `uk`, `zh-CN`, `zh-TW`).
- Animações regidas por uma filosofia explícita (`AGENTS.md` § UI animation philosophy): easing padrão `cubic-bezier(0.23, 1, 0.32, 1)`, durações assimétricas (~200ms enter / ~140ms exit), accordion via `grid-template-rows: 0fr → 1fr` (helpers `.accordion-collapsible` em `apps/web/src/index.css`).
- Componentes mais reutilizados (do snapshot semântico): `ProjectView.tsx` (42 importadores), `SettingsDialog.tsx` (25), `EntryShell.tsx` (24), `FileViewer.tsx`, `ChatPane.tsx`, `AssistantMessage.tsx`, `ChatComposer.tsx`.
- CLI interaction: cada capability nova precisa pousar simultaneamente endpoint HTTP (`apps/daemon/src/*-routes.ts`), surface UI (`apps/web/src/`) e subcomando `od ...` (`apps/daemon/src/cli.ts`).

## Development Tools Overview

- `pnpm tools-dev` — lifecycle local (start/stop/status/logs/run/inspect/check). Único ponto de entrada — não recriar aliases `dev`/`start`/`daemon` na raiz.
- `pnpm tools-pack` — build/install/start/stop/logs/uninstall/cleanup/list/reset de artefatos empacotados (mac/win/linux) e preparação de release artifacts.
- `pnpm tools-pr` — control-plane somente-leitura para PR duty (lane, classify, view, list). Nunca aprova/mergeia/comenta — esses efeitos são `gh` explícitos.
- `pnpm tools-serve` — fixture services locais (ex.: `start updater`).
- `pnpm guard`, `pnpm typecheck` — gates de validação obrigatórios antes de PR.

Veja [Tooling](./tooling.md) para a referência completa de comandos.

## Getting Started Checklist

1. Instale Node `~24` (use Corepack para deixar pnpm na versão pinada `10.33.2`).
2. Clone o repositório e rode `pnpm install` na raiz.
3. Se o `pnpm-lock.yaml` mudou, rode `pnpm nix:update-hash` e revalide com `nix flake check` (ou confie no gate `Validate workspace` do PR).
4. Inicie o stack local com `pnpm tools-dev` (gerencia daemon → web → desktop).
5. Para um loop de Web/CI mais leve: `pnpm tools-dev run web --daemon-port 17456 --web-port 17573`.
6. Inspecione status e logs: `pnpm tools-dev status --json` e `pnpm tools-dev logs --json`.
7. Para fixar uma versão de fixtures de updater: `pnpm tools-serve start updater`.
8. Antes de abrir PR: rode no mínimo `pnpm guard` e `pnpm typecheck`, mais os testes/build do pacote tocado (ex.: `pnpm --filter @open-design/web test`).
9. Leia [Development Workflow](./development-workflow.md) para branching, code review e bug follow-up.

## Next Steps

- Para entender camadas, boundaries e padrões detectados, abra [Arquitetura](./architecture.md).
- Para o fluxo Web → daemon → agente → SSE → artefatos, abra [Data Flow](./data-flow.md).
- Para política de segredos, OWASP review e o `Co-authored-by` policy, abra [Security](./security.md).
- Documentos canônicos do projeto: `README.md`, `QUICKSTART.md`, `CONTRIBUTING.md`, `docs/spec.md`, `docs/architecture.md`, `docs/skills-protocol.md`, `docs/agent-adapters.md`, `docs/modes.md`, `docs/roadmap.md`, `docs/code-review-guidelines.md`, `specs/current/maintainability-roadmap.md`.
- Diretivas por camada: `apps/AGENTS.md`, `packages/AGENTS.md`, `tools/AGENTS.md`, `e2e/AGENTS.md`.
- Para o modelo de canais (`beta`/`nightly`/`preview`/`stable`), identidade de app empacotado e harness de updater, leia `tools/pack/AGENTS.md` antes de tocar o updater.
