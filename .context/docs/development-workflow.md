---
type: doc
name: development-workflow
description: Day-to-day engineering processes, branching, and contribution guidelines
category: workflow
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Development Workflow

Trabalho diário no Open Design segue três princípios não-negociáveis:

1. **Lifecycle por `pnpm tools-dev`** — daemon, web e desktop são iniciados, parados, inspecionados e logados pelo mesmo control-plane. Sem aliases `pnpm dev`/`pnpm start`/`pnpm daemon` na raiz.
2. **Branching estilo branch-flow** — `main` e `develop` são protegidas. Trabalho novo entra por branches descritivas mergeadas via PR no GitHub (CLI: `gh`).
3. **Bug follow-up dirigido por red-spec** — bugs viram testes falhando antes de ganhar fix. Cheaper-test-layer-first (e2e Vitest → app Vitest → Playwright UI → harness nativo).

A combinação garante que dois colaboradores rodando o stack ao mesmo tempo em namespaces distintos não colidam, que a integração entre Web/Daemon nunca silenciosamente divirja, e que regressões re-aparecem como specs vermelhas.

## Branching & Releases

- **`main`** — branch protegida; trunk de release. Merges acontecem só via PR aprovado e com checks verdes.
- **`develop`** — branch protegida; staging integrativo (quando aplicável ao fluxo do time). Não force-pushe.
- **Feature branches** — nomeação livre mas descritiva (ex.: `fix/chat-retry`, `feat/orbit-rerun`, `chore/i18n-coverage`). Sempre saem de `main` (ou `develop` quando o time estiver usando-a como base ativa).
- **Conventional Commits** — títulos e commits seguem `type(scope): subject` (`feat(web): ...`, `fix(daemon): ...`, `chore(tools-pr): ...`, `test(e2e): ...`, `docs: ...`). Os commits recentes (`fix(web): retry failed chat runs...`, `feat(mcp): add write_file, delete_file, delete_project tools`, `test(web): mock useI18n in ProjectView reattach-restore suite`) ilustram o padrão.
- **PR CLI** — `gh` para abrir/visualizar/aprovar PR. Para triagem maintainer, `pnpm tools-pr` (somente leitura sobre `gh`).
- **Linkar issues** — use `Fixes #N` / `Closes #N` / `Resolves #N` no corpo do PR. Habilita o reverse lookup release-time (`gh issue view N --json closedByPullRequestsReferences` → `git tag --contains <merge sha>`).
- **Sem `Co-authored-by`** — política de commit do repo: nenhum trailer `Co-authored-by` em commits. Veja [Security](./security.md) para o porquê de supply-chain.
- **Release channels** — `beta` (R&D diário), `nightly` (gate interno de stable), `preview` (early-access independente com rigor de stable, versões `X.Y.Z-preview.N`), `stable` (entrega formal, depende apenas de nightly). Identidade de app empacotado é channel-distinct: `Open Design`, `Open Design Beta`, `Open Design Preview`.
- **Tagging** — releases atadas por scripts em `scripts/release-{stable,nightly,preview,beta}.ts`.
- **NUNCA force-push em main/master**; `pnpm tools-pr` orienta isso via warnings antes de operações destrutivas.

## Local Development

Comandos essenciais (rodados da raiz do repo):

- Instalar deps: `pnpm install`. Após mudanças em manifests, workspace layout, command entrypoints ou bin/link, rode novamente.
- Atualizar hash Nix após lockfile change: `pnpm nix:update-hash` + `nix flake check --print-build-logs --keep-going` (ou confie no gate `Validate workspace` do PR).
- Iniciar stack completo: `pnpm tools-dev` — gerencia daemon → web → desktop.
- Apenas Web foreground (para Playwright webServer): `pnpm tools-dev run web --daemon-port 17456 --web-port 17573`.
- Apenas Web start em background: `pnpm tools-dev start web`.
- Status: `pnpm tools-dev status --json`.
- Logs: `pnpm tools-dev logs --json` ou por namespace `pnpm tools-dev logs --namespace <name> --json` (paths devem ficar sob `.tmp/tools-dev/<namespace>/...`).
- Inspecionar desktop: `pnpm tools-dev inspect desktop status --json` e `pnpm tools-dev inspect desktop screenshot --path /tmp/open-design.png`.
- Parar: `pnpm tools-dev stop`.
- Health-check de pré-requisitos: `pnpm tools-dev check`.
- Servir fixtures de updater determinísticas: `pnpm tools-serve start updater`.
- Pre-flight de PR: `pnpm guard` e `pnpm typecheck` (ambos obrigatórios) + testes/build do pacote tocado: `pnpm --filter @open-design/web test`, `pnpm --filter @open-design/daemon test`, etc.
- Build de package específico: `pnpm --filter @open-design/web build`, `pnpm --filter @open-design/daemon build`, etc.
- Build packaged: `pnpm tools-pack mac build --to all`, `pnpm tools-pack win build --to nsis`, `pnpm tools-pack linux build --to appimage` (com `--containerized` opcional).

Variáveis de ambiente relevantes:

- `OD_PORT` / `OD_WEB_PORT` — exportados por `tools-dev` para o proxy Web e o listener Web. Não use `NEXT_PORT`.
- `OD_DATA_DIR` — relocaliza toda runtime data (incluindo SQLite e artefatos). Usado por Playwright e modules Nix.
- `OD_MEDIA_CONFIG_DIR` — override estreito; só relocaliza `media-config.json`. Precedência: `OD_MEDIA_CONFIG_DIR > OD_DATA_DIR > <projectRoot>/.od`.
- `OD_RESOURCE_ROOT` — em packaged, aponta apenas para `skills/`, `design-systems/`, `frames/`. Nunca para Next output.

## Code Review Expectations

Use [`docs/code-review-guidelines.md`](../../docs/code-review-guidelines.md) como o standard de review do repositório. O caminho de leitura top-down:

1. **Product relevance test** — a mudança pertence a este produto?
2. **Forbidden surfaces** — toca arquivo proibido (`apps/nextjs` ressuscitado, `packages/shared` restaurado, `.od/`/`.tmp/` commitados, `Co-authored-by` trailers)?
3. **Ownership / scope** — autor entende o domínio? Escopo razoável?
4. **Matching lane** — code/tests default, contract/protocol, design-system, skill, ou craft?
5. **Checklist** — checklist da lane.
6. **Comments** — bloqueante x sugestão x nit, fundamentado.
7. **Approval bar** — só maintainers fecham PR (em vez de pedir mudanças), e somente quando não-salvageable.

Antes de revisar mudanças em `apps/`, `packages/`, `tools/`, `e2e/`, **leia o `AGENTS.md` do diretório** e aplique seus boundaries locais (ex.: `apps/web/**` não pode importar `apps/daemon/src/**`).

Feedback bloqueante deve focar em: correctness, segurança/secrets, integridade de dados, violação de boundary do repo, quebra de contract/migration, validation obrigatória ausente, ou risco alto de maintainability.

Tooling de PR-duty (maintainers):

- `pnpm tools-pr list` — triagem da fila aberta por lane e bucket de review.
- `pnpm tools-pr list --bucket=merge-ready,approved-blocked`.
- `pnpm tools-pr list --lane=skill,contract --json`.
- `pnpm tools-pr view 1180` / `--json` — brief factual de um PR.
- `pnpm tools-pr classify --all` — tag JSON do queue completo.
- `pnpm tools-pr assignment` — visão de ownership + idle/blocker.

`tools-pr` é **read-only sobre a superfície do PR**: nunca aprova, comenta, fecha, mergeia. Essas ações continuam sendo `gh` explícitos. Dicionário completo de tags e operational playbook em [`tools/pr/AGENTS.md`](../../tools/pr/AGENTS.md).

Template de PR ([`.github/pull_request_template.md`](../../.github/pull_request_template.md)) — preencha todas as seções:

- **Why** responde *use case do autor* + *dor endereçada* (user problem / technical debt / prod issue / unblocker). Não basta repetir o título.
- **What users will see** descreve do ponto de vista do usuário (clique, novo elemento, mudança de default), não do código.
- **Surface area checklist** — marque todo box que aplica: UI, CLI, contracts, extension points (`skills/`, `design-systems/`, `design-templates/`, `craft/`), CLI flags, env vars, i18n keys, novas deps no root `package.json`. Se marcou UI, marque CLI também (regra UI/CLI dual-track) ou explique no corpo do PR por que a outra superfície não se aplica.
- **Screenshots** para mudanças em UI: mostre o entry point (onde o usuário descobre a mudança), preferindo before/after para mudanças de comportamento.
- **Bug PR**: linke a red-spec test que reproduz o bug e confirme red em `main` + green no branch.

## Bug follow-up workflow

Playbook de prática recente (não-contrato — use julgamento quando o caso fugir):

- **Lidere com red spec**. Codifique o bug como teste falsificável antes de qualquer alteração de source.
- **Tente o layer mais barato primeiro**: e2e Vitest no boundary HTTP → app Vitest → Playwright UI → harness nativo.
- **Mantenha escopo do spec**. Defeitos descobertos fora do bug original viram follow-up próprio com red spec próprio. Liste no "Adjacent issues" do PR.
- **Fix lê como invariante**. Prefira helper nomeado com docblock descrevendo o que precisa valer, ao invés de `if` guard com comentários apologéticos.
- **Diff contra baseline**. Quando há falhas pré-existentes vizinhas, stash ou checkout upstream antes de declarar "sem regressão".
- **Linke a issue no corpo do PR** (`Fixes #N`).
- **Stage human verification** para bugs visíveis: monte buggy-vs-fix (dois namespaces concorrentes, um em `main`, outro no branch); seed via HTTP APIs de produção, nunca via backdoor de teste.

Exemplo de loop completo: `e2e/tests/dialog/stop-reconciles-message.test.ts` (issue #135).

## Validation strategy

- Mudanças em package/workspace/command-entry → `pnpm install`.
- Mudanças em `pnpm-lock.yaml` → `pnpm nix:update-hash` + `nix flake check`.
- Pré-PR mínimo: `pnpm guard` e `pnpm typecheck`. Sem aliases `pnpm test` / `pnpm build` na raiz; rode os filters do pacote tocado.
- Web loop local: `pnpm tools-dev run web --daemon-port <p1> --web-port <p2>`.
- Desktop validation (em máquina com GUI): `pnpm tools-dev` + `pnpm tools-dev inspect desktop status` + screenshot.
- Mudanças em stamp/namespace: rode duas namespaces concorrentes + `inspect eval` + `inspect screenshot` para cada.
- Mudanças em paths/logs: `pnpm tools-dev logs --namespace <name> --json` confirmando paths sob `.tmp/tools-dev/<namespace>/...`.

## Onboarding Tasks

- Leia `AGENTS.md` (raiz) e o `AGENTS.md` da camada onde for trabalhar.
- Rode `pnpm tools-dev check` para validar pré-requisitos locais.
- Acompanhe a fila com `pnpm tools-pr list` para entender o que está em fly.
- Para entender o contrato de capability, leia o trio: route handler em `apps/daemon/src/*-routes.ts` + DTO em `packages/contracts/src/api/` + subcomando em `apps/daemon/src/cli.ts`. Trabalhe um exemplo simples como `od automation` mirando `/api/routines`.
- Para entender o pipeline de release/canal, leia `tools/pack/AGENTS.md` § Packaged auto-update architecture and harness antes de tocar o updater.
- Consulte `docs/spec.md`, `docs/architecture.md`, `docs/skills-protocol.md`, `docs/agent-adapters.md`, `docs/modes.md` para depth conceitual.

Relacionados: [Testing Strategy](./testing-strategy.md), [Tooling](./tooling.md), [Security](./security.md), [Arquitetura](./architecture.md).
