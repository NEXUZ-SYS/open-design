---
type: skill
name: Feature Breakdown
description: Break down features into implementable tasks. Use when Planning new feature implementation, Breaking large tasks into smaller pieces, or Creating implementation roadmap
skillSlug: feature-breakdown
phases: [P]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill quando estiver planejando uma feature multi-superfície no Open Design e precisar fatiá-la em PRs/tarefas implementáveis. Casos típicos:

- Capacidade nova visível ao usuário (requer dual-track UI + CLI + HTTP + contract).
- Mudança que cruza várias áreas owned (`apps/web` + `apps/daemon` + `packages/contracts` + `tools/*` + `e2e/`).
- Evolução de protocolo (sidecar, SSE, persisted format) com plano de migração.
- Nova skill ou design system com 9-section `DESIGN.md`.
- Onboarding de novo coding-agent CLI (uma linha em `apps/daemon/src/agents.ts` + parser stream se aplicável).

Não use para fix de 1-arquivo. Não use sem antes ter aberto discussão/issue para features não-triviais (regra do `CONTRIBUTING.md`).

## Instructions

1. **Escreva o "Why" do PR-mãe primeiro.** Use case do autor + dor sendo endereçada (user-facing pain, tech debt, prod issue, unblocker). Sem isso, é cedo demais para quebrar.
2. **Liste superfícies tocadas via Surface area checklist do `.github/pull_request_template.md`:**
   - **UI** — `apps/web` / `apps/desktop` (page/dialog/panel/menu/setting/empty state).
   - **Keyboard shortcut** — novo/alterado.
   - **CLI / env var** — novo `od <sub>`, flag de `tools-dev`/`tools-pack`/`tools-pr`, novo `OD_*`.
   - **API / contract** — novo `/api/*`, novo evento SSE, mudança em `packages/contracts`.
   - **Extension point** — novo em `skills/`, `design-systems/`, `design-templates/`, `craft/`, mudança em skills protocol.
   - **i18n keys** — novas chaves nas 18 locales.
   - **New top-level dependency** — root `package.json`.
   - **Default behavior change** — modelo padrão, schema SQLite, auto-network, auto-install.
3. **Aplique a regra dual-track UI/CLI** se a feature for visível ao usuário: HTTP endpoint + contract type + UI surface + `od` subcommand registrado em `SUBCOMMAND_MAP` — **mesmo PR**. Não fatie em "CLI depois".
4. **Identifique a costura pública.** Multi-area changes só passam se cruzarem HTTP API, DTO compartilhada, sidecar protocol, primitiva de package, comando, formato persistido ou formato de resource. O dono do contract sobe primeiro.
5. **Quebre por owner primary**, não por tipo de arquivo. Cada chunk tem um lane do `docs/code-review-guidelines.md §4`:
   - Default (code/test/comando)
   - Contract & protocol
   - Design-system
   - Skill
   - Craft
6. **Ordene por dependência arquitetural:**
   - Contract antes dos consumers (ou no mesmo PR).
   - Migration script + janela de leitura compatível antes de breaking change persistido.
   - Skill core antes de wiring no daemon.
7. **Critério de aceite por chunk.** Inclua:
   - Path do red spec (e2e Vitest na fronteira HTTP, app-local Vitest, Playwright em `e2e/ui/`).
   - Comandos de validação esperados (`pnpm guard`, `pnpm typecheck`, `pnpm --filter @open-design/<pkg> test|build`).
   - Surface area boxes a marcar.
8. **Flag forbidden surfaces cedo.** Se o plano pede `apps/nextjs`, alias raiz, ou import cruzado privado, replaneje antes de codar.
9. **Paralelizável vs sequencial.** Marque chunks que podem rodar em paralelo (geralmente UI + e2e + i18n após contract estável).
10. **Verificação humana para UI/animação/condição-de-corrida.** Encene buggy-vs-fix com dois namespaces concorrentes (`pnpm tools-dev run web --daemon-port ...`).

## Examples

**Feature: nova capacidade "Submit tool_result via CLI"**

```
## Feature: od runs:tool-result CLI subcommand

### Surface area (do PR-mãe)
- [x] API / contract — endpoint /api/runs/:id/tool-result já existe
- [x] CLI / env var — novo `od runs:tool-result`
- [ ] UI — UI já existe (AskUserQuestionCard)

### Chunk 1: Contract (lane 4.2)
- packages/contracts/src/api/runs.ts: garantir SubmitToolResultRequest exportado
- packages/contracts test cobre o type
- Aceite: `pnpm --filter @open-design/contracts build`

### Chunk 2: CLI subcommand (lane 4.1, default)
- apps/daemon/src/cli.ts: registrar `runs:tool-result` em SUBCOMMAND_MAP
- Suporta --json e --prompt-file <path|->
- Aceite: e2e/tests/cli/runs-tool-result.test.ts (red→green)

### Chunk 3: docs (lane docs)
- docs/agent-adapters.md: documentar uso para hermes-agent
- README atualizado se relevante

### Dependências
- Chunk 2 depende de Chunk 1.
- Chunk 3 pode ir paralelo a Chunk 2 após contract estável.

### Verificação humana
N/A — surface CLI, validado via e2e Vitest.
```

**Feature: skill nova "deck-pitch"**

```
## Feature: deck-pitch skill

### Chunks
1. skills/deck-pitch/SKILL.md + assets mínimos (lane 4.4 skill)
2. e2e/tests/skills/deck-pitch-loads.test.ts (lane default)
3. docs/skills-protocol.md ajuste se introduzir novo padrão

### Dependências
1 antes de 2. 3 paralelo se aplicável.

### Aceite por chunk
1: `pnpm tools-dev run web`, picker mostra skill, render gera artifact via API HTTP.
2: red spec aponta para carga de skills via daemon HTTP.
3: doc PR rodando `pnpm guard` + `pnpm typecheck`.
```

## Guidelines

- **Surface area dual-track.** Capacidade UI-only não embarca para PR de feature (regra do `AGENTS.md` "Capability exposure").
- **Contract antes do consumer** (lane 4.2 do code-review).
- **Lane match por chunk.** Se um chunk cruza lanes, ele tem um owner primário.
- **Forbidden surfaces** (`apps/nextjs`, aliases raiz, imports cruzados privados, shapes fora de `packages/contracts`) → replanejamento imediato.
- **9 seções fixas** para design-system, slug ASCII.
- **Skill = pasta sob `skills/` com `SKILL.md`** + opcional extensão `od:` (sem registration step).
- **Sem aggregate alias na raiz** (`pnpm test`, `pnpm build`, `pnpm dev`). Comandos são package-scoped ou tool-scoped.
- **i18n: chave em `types.ts` primeiro**, depois nas 18 locales.
- **Stamps do sidecar têm 5 campos** — mudanças em runtime topology não devem expandir isso sem PR dedicado em `packages/sidecar-proto`.
- **Verificação humana stage** para mudanças visíveis (dois namespaces concorrentes, dados só via API HTTP).

## Resource Strategy

- `scripts/` para template de surface-area-checklist gerado a partir de um diff staged.
- `references/` para tabela longa lane × típico chunk × validation suggestion.
- `assets/` raramente — diagramas só se realmente clarificarem a fatiação.
- Link cruzado para `docs/code-review-guidelines.md §4` em vez de duplicar lane rules.
