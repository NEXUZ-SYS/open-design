---
type: doc
name: testing-strategy
description: Test frameworks, patterns, coverage requirements, and quality gates
category: testing
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Testing Strategy

A estratégia segue o princípio **"cheapest layer first"** descrito em `AGENTS.md` § Bug follow-up workflow: codifique o sintoma como teste falsificável **no layer mais barato que ainda enxergue o bug** (e2e Vitest no boundary HTTP → app Vitest → Playwright UI → harness nativo), valide red contra `main`, então só implemente o fix. Specs caros (Playwright, packaged native) ficam para casos onde o layer barato não consegue observar.

Cobertura é organizada por **escopo de boundary**: tests de unit/integration vivem com o pacote dono (em `tests/` irmão de `src/`), e tests que cruzam apps/pacotes vão para `e2e/`. Cross-cutting consistency checks pertencem ao `e2e/tests/` ao invés de borrowed source de outro app.

## Test Types

- **Unit / integration por pacote** — Vitest. Arquivos `*.test.ts` / `*.test.tsx` em `tests/` irmão de `src/` (não dentro de `src/`).
  - `apps/web/tests/` — testes da Web (components, providers, runtime, state, utils, i18n). Usa jsdom/Testing Library.
  - `apps/daemon/tests/` — testes do daemon (rotas, runtimes, runs, sse-response, critique, connectors, plugins).
  - `apps/desktop/tests/main/` — testes da casca Electron.
  - `apps/landing-page/...` — testes do site público.
  - `apps/packaged/tests/` — testes do entry empacotado.
  - `packages/contracts/tests/`, `packages/host/tests/`, `packages/sidecar-proto/tests/`, `packages/sidecar/tests/`, `packages/platform/tests/` — testes dos pacotes compartilhados.
  - `tools/dev/tests/`, `tools/pack/tests/` — testes dos control-planes.
- **E2E smoke (Vitest)** — `e2e/specs/` e `e2e/tests/`. APIs Node, sem JSX/jsdom/Testing Library. Atravessam app/package/resource boundaries.
  - `specs/` (regressão de capability core, suitable for PR/release gate) — files `*.spec.ts`. Cada spec descreve **uma capability quase-ortogonal** (e.g. `dialog/main.spec.ts`, `orbit/run.spec.ts`, `pet/main.spec.ts`).
  - `tests/` (coverage local hotspot mais amplo) — files `*.test.ts`. Ex.: `tools-dev/inspect.test.ts`, `e2e/tests/dialog/stop-reconciles-message.test.ts`, `e2e/tests/critique-coverage.test.ts`.
  - Smoke não-UI: **pure inspect by default** — daemon/web APIs, sidecar IPC, `tools-dev`/`tools-pack` inspect, logs, reports, screenshots. Não use Playwright para chains não-UI.
- **Playwright UI** — `e2e/ui/` flat. Apenas `*.test.ts` Playwright; sem subdirs, sem TSX, sem Vitest/jsdom/RTL. Ex.: `e2e/ui/critique-theater.test.ts`.
- **Web component / runtime** — `apps/web/tests/components/Theater/`, `apps/web/tests/components/Theater/state/`, `apps/web/tests/components/Theater/hooks/`, etc. **Não** mover esses para `e2e/ui/`.
- **Style policy / guard** — `scripts/style-policy.test.ts` (Node `--test`) + `scripts/guard.ts` (rodado via `pnpm guard`).
- **Visual regression** — `playwright.visual.config.ts` no root do `e2e/`.
- **Native packaged harness** — `pnpm tools-pack <plat> inspect ...` com `eval`/`screenshot` para validar UI empacotada por canal.

## Running Tests

Comandos típicos (rodados da raiz, exceto quando indicado):

- Workspace typecheck completo: `pnpm typecheck` (roda `pnpm -r --workspace-concurrency=4 --if-present run typecheck` + `tsc` dos scripts).
- Guard (style policy, dependency spec, JS allowlist): `pnpm guard`.
- Web Vitest: `pnpm --filter @open-design/web test`.
- Daemon Vitest: `pnpm --filter @open-design/daemon test`.
- Package Vitest: `pnpm --filter @open-design/contracts test`, `pnpm --filter @open-design/host test`, `pnpm --filter @open-design/sidecar-proto test`, `pnpm --filter @open-design/sidecar test`, `pnpm --filter @open-design/platform test`.
- E2E (do diretório `e2e/`):
  - Caso único: `pnpm test specs/mac.spec.ts` ou `pnpm test tests/tools-dev/inspect.test.ts`.
  - Todos os specs: `pnpm test specs`.
  - Todos os tests: `pnpm test tests`.
  - Playwright: `pnpm exec playwright test -c playwright.config.ts` (listing: `--list`).
  - Limpar artefatos Playwright: `pnpm exec tsx scripts/playwright.ts clean`.
  - Typecheck dedicado: `pnpm typecheck`.
- i18n coverage: `pnpm i18n:check` / `pnpm i18n:coverage`.
- Não existem aliases root `pnpm test` ou `pnpm build` por design.

Validação típica antes de PR:

1. `pnpm guard`
2. `pnpm typecheck`
3. Filters do pacote tocado (test + build quando aplicável).
4. Quando muda stamp/namespace: rode duas namespaces concorrentes + `pnpm tools-dev inspect desktop eval` + `inspect screenshot` para cada.
5. Quando muda paths/logs: `pnpm tools-dev logs --namespace <name> --json` e verifique paths sob `.tmp/tools-dev/<namespace>/...`.

## Quality Gates

- **`pnpm guard`** — gate obrigatório. Aplica style policy (CSS hardcoded colors via `scripts/style-policy.ts`), dependency spec (`DependencySpecViolation`/`DependencySpecStats` em `scripts/guard.ts`), JS allowlist (qualquer `.js`/`.mjs`/`.cjs` novo precisa de razão explícita). Inclui `node --import tsx --test scripts/style-policy.test.ts`.
- **`pnpm typecheck`** — gate obrigatório. Workspace-wide via `pnpm -r --workspace-concurrency=4`. Falha em chave i18n ausente em qualquer das 18 locales (`apps/web/src/i18n/types.ts`).
- **Vitest do pacote tocado** — sempre rode com `--filter`.
- **e2e specs** — gating para PR/release de capability core (mac, dialog, orbit, pet, packaged). Não inflar `e2e/specs/` antes da capability merecer always-on signal.
- **e2e tests** — coverage de hotspot local; deletáveis quando produto evolui. Não construir matriz especulativa antes de o core spec provar relevância.
- **Playwright UI** — gates específicos via configs em `e2e/playwright.config.ts` e `playwright.visual.config.ts`. Cada suite precisa rodar em **namespace isolado**. Sucesso → mantém só report curado e artifacts de valor + limpa scratch. Falha → preserva runtime scratch, logs, mock requests, screenshots, report pointers.
- **PR Validate workspace gate** — roda `pnpm install` integridade + `nix flake check` (ou o equivalente CI). Mudanças em `pnpm-lock.yaml` exigem `pnpm nix:update-hash`.
- **External services** — testes não podem depender de chaves de API reais nem contas de provider reais. Mocks server-level temporários, não UI-level route patching.
- **Test backdoors PROIBIDOS para verification humana** — seeding de dados para verificação de bug visível só pode usar HTTP APIs de produção; backdoors source-level invalidam a verificação.

Convenções de naming e estrutura:

- `specs/` files: `*.spec.ts`.
- `tests/` files: `*.test.ts`.
- `ui/` files: flat `*.test.ts` Playwright.
- Basenames curtos (3 palavras ou menos): `main.spec.ts`, `run.spec.ts`, `inspect.test.ts`, `report.test.ts`. Prefira hierarquia de diretórios em vez de filenames longos.
- E2E pode usar import alias `@/*` para `lib/*` (local ao package `e2e`).

## Troubleshooting

- **Falhas vizinhas pré-existentes**: faça `git stash` ou checkout de upstream antes de declarar "sem regressão". `AGENTS.md` § Bug follow-up workflow é explícito sobre diff against baseline.
- **`better-sqlite3` no Windows**: compila do source via node-gyp (~2 min); exige Visual Studio Build Tools 2022+. Falha esperada — não é regressão.
- **Playwright reports inchando o repo**: gitignored por design. Use `pnpm exec tsx scripts/playwright.ts clean` para limpar artefatos locais.
- **Suites flaky em CI**: prefira preservar runtime scratch (logs, screenshots, mocks) no fail-path do suite — `lib/vitest/report.ts` é o report boundary para isso. `createSmokeSuite(...).with.toolsDev(...)` compõe lifecycle ligado a namespace.
- **Race conditions de UI**: para bug visível com UI / platform-native / animação, monte buggy-vs-fix em dois namespaces concorrentes (um em `main`, outro no branch). Seed via HTTP APIs de produção.
- **TodoWrite / AskUserQuestion specs**: cuidar com edge cases de `dedupeSnapshotToolRetries` em `apps/web/src/components/AssistantMessage.tsx`. `pendingHostAnswers` órfãos: ver `apps/daemon/src/server.ts` (`run.stdinOpen`, ordering de `turn_end`).
- **i18n adicione chave**: adicione primeiro em `apps/web/src/i18n/types.ts`; sem isso, typecheck reclama. Depois preencha as 18 locales.
- **Helpers reusáveis** — promover lógica para `e2e/lib/` (Vitest atomics em `e2e/lib/vitest/`, Playwright em `e2e/lib/playwright/`, Desktop em `e2e/lib/desktop/`) ou — se realmente reusável entre pacotes — para um package puro (`packages/contracts`).
- **Exemplo de loop completo** (red e2e spec → fix → green): `e2e/tests/dialog/stop-reconciles-message.test.ts` (issue #135).

Relacionados: [Development Workflow](./development-workflow.md), [Arquitetura](./architecture.md), [Tooling](./tooling.md).
