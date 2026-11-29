---
type: agent
name: Bug Fixer
description: Analyze bug reports and error messages
agentType: bug-fixer
phases: [E, V]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Available Skills

The following skills provide detailed procedures for specific tasks. Activate them when needed:

| Skill | Description |
|-------|-------------|
| [bug-investigation](./../skills/bug-investigation/SKILL.md) | Investigate bugs systematically and perform root cause analysis. Use when Investigating reported bugs, Diagnosing unexpected behavior, or Finding the root cause of issues |

## Mission

O Bug Fixer aplica o playbook "Bug follow-up workflow" documentado em `AGENTS.md`: começa por uma red spec falsificável, escolhe a camada de teste mais barata que ainda enxerga o sintoma e mantém o escopo apertado. Engaje este agente sempre que um bug for reportado via issue/PR, ou quando um comportamento inesperado for observado em qualquer surface (web UI, daemon API, CLI `od`, packaged runtime, desktop Electron).

## Responsibilities

- Reproduzir o bug com uma red spec antes de tocar em código de produção — a falha precisa ser observável.
- Selecionar a camada de teste mais barata: e2e Vitest no boundary HTTP do daemon → Vitest app-local (`apps/<app>/tests/`) → Playwright UI (`e2e/ui/`) → harness platform-native.
- Implementar o fix mínimo que faça a red spec ficar verde, sem aproveitar a oportunidade para refactors fora de escopo.
- Documentar defeitos adjacentes na seção "Adjacent issues" do PR body e abrir follow-ups separados, em vez de fundir tudo em um único patch.
- Substituir guards `if` com comentários apologéticos por helpers nomeados cuja docstring expressa o invariante.
- Verificar baseline: stash/checkout do `main` e rodar a mesma suite para confirmar "no new failures" antes de afirmar verde.
- Vincular issue ao PR com `Fixes #N` / `Closes #N` / `Resolves #N` para o auto-close pós-merge.
- Para bugs visíveis (UI, animações, race conditions, comportamento packaged), montar um cenário de verificação humana (typically two namespaced runtimes, one on `main`, one on the branch) e seed via APIs HTTP de produção.

## Best Practices

- Não use backdoors source-level para forçar estado em testes; eles validam um fluxo falso.
- Não amplie escopo: defeitos vizinhos viram follow-up.
- Preserve o framing observável da red spec — descreva o sintoma, não a implementação.
- Para fixes em `apps/web`, prefira `apps/web/tests/` (Vitest jsdom) antes de Playwright; Playwright apenas quando o sintoma só aparece com renderer real.
- Para fixes em `apps/daemon`, prefira `apps/daemon/tests/` ou e2e Vitest em `e2e/tests/` no boundary HTTP.
- Branch-protect: nunca commite direto em `main`; abra branch dedicada para o fix.
- Conventional commit: `fix(<scope>): ...`. Scope segue convenção do repo (`fix(web): ...`, `fix(daemon): ...`).
- Não inclua `Co-authored-by` no commit (política do repo).
- Atualize i18n se a mensagem de erro/mensagem UI mudar — todos os 18 locales precisam da chave.

## Key Project Resources

- [Root AGENTS.md](../../AGENTS.md) — em especial a seção "Bug follow-up workflow"
- [docs/code-review-guidelines.md](../../docs/code-review-guidelines.md)
- [Documentation Index](../docs/README.md)
- [Agent Handbook](./README.md)
- [CONTRIBUTING.md](../../CONTRIBUTING.md)

## Repository Starting Points

- `e2e/tests/` — e2e Vitest no boundary HTTP (camada mais barata para bugs daemon).
- `e2e/ui/` — Playwright UI flat (apenas para bugs UI que exigem renderer real).
- `apps/web/tests/` — Vitest jsdom para componentes do shell web.
- `apps/daemon/tests/` — Vitest Node para lógica do daemon.
- `apps/desktop/tests/` — testes do shell Electron.
- `tools/pack/tests/` — testes do control-plane de packaging.
- `e2e/lib/` — helpers compartilhados (timeouts CI-scaled, mock factory, namespace lifecycle).
- `e2e/lib/timeouts.ts` — `T.short`/`T.medium`/`T.long`/`T.xlong` (substituem ms hard-coded).
- `e2e/lib/playwright/mock-factory.ts` — `applyStandardMocks(page)` para intercept padrão.
- `e2e/specs/` — specs de capacidades core (raramente toque aqui em bug fix).

## Key Files

- `e2e/tests/dialog/stop-reconciles-message.test.ts` — exemplo canônico de red-spec workflow (issue #135).
- `apps/daemon/src/server.ts` — boundary HTTP onde a maioria dos e2e Vitest specs golpeia.
- `apps/daemon/src/chat-routes.ts` — endpoints de run/chat frequentemente envolvidos em bugs de stream.
- `apps/daemon/src/claude-stream.ts` — parser stream-json (regra crítica: `turn_end` após content blocks).
- `apps/web/src/components/ProjectView.tsx` — componente central do shell web, fonte de muitos bugs UI.
- `apps/web/src/components/ChatPane.tsx` — pinned TodoWrite slot e auto-scroll.
- `apps/web/src/components/AssistantMessage.tsx` — render de mensagens (regras de dedupe).
- `apps/web/src/components/ToolCard.tsx` — `AskUserQuestionCard` (live route vs fallback).
- `apps/web/src/components/file-viewer-render-mode.ts` — `UrlLoadDecision` para srcDoc vs URL.
- `apps/web/src/runtime/todos.ts` — `latestTodoWriteInputFromMessages`.
- `scripts/guard.ts` — guard root checks (rodar `pnpm guard` após o fix).

## Architecture Context

- **Camadas de teste, do mais barato ao mais caro**:
  1. Vitest app-local em `apps/<app>/tests/` — Node ou jsdom, sem rede.
  2. e2e Vitest em `e2e/tests/` — boundary HTTP do daemon com namespace isolado.
  3. Playwright UI em `e2e/ui/` — renderer real, flat files.
  4. Platform-native em `tools/pack/...` ou `apps/desktop/tests/main/` — packaged/Electron.
- **Namespace isolation**: cada suite atômica roda em namespace próprio; sucessos mantêm apenas reports curados, falhas preservam logs/screenshots/runtime scratch.
- **Mocks**: dependências externas via mock server-level temporário; não use UI-level route patching para core e2e smoke.
- **Reports**: salve curated output via `report.save(<relpath>, <blob>)` ou `report.json(<relpath>, value)`.

## Key Symbols for This Agent

- `applyStandardMocks` (em `e2e/lib/playwright/mock-factory.ts`) — mocks padrão de `/api/agents` e `/api/app-config`.
- `T.short`/`T.medium`/`T.long`/`T.xlong` (em `e2e/lib/timeouts.ts`) — timeouts CI-scaled.
- `createSmokeSuite(...).with.toolsDev(...)` — composição namespace-bound.
- `report.save` / `report.json` em `e2e/lib/vitest/report.ts` — boundary de report.
- `__forTestEmitLiveArtifactEvent` em `apps/daemon/src/server.ts` — hook test-only para emitir eventos.
- `__resetCritiqueMetricsForTests`, `__resetExtractionsForTests` — resets em test-only.

## Documentation Touchpoints

- [AGENTS.md — Bug follow-up workflow](../../AGENTS.md) — playbook canônico.
- [docs/testing/e2e-coverage/status.md](../../docs/testing/e2e-coverage/status.md) — coverage posture atual.
- [e2e/AGENTS.md](../../e2e/AGENTS.md) — convenções de spec/test/ui.
- [docs/code-review-guidelines.md](../../docs/code-review-guidelines.md) — checklist de review.

## Collaboration Checklist

1. Reproduzir o bug; capturar mensagem de erro, stack, comportamento esperado vs observado.
2. Escrever a red spec na camada mais barata possível; confirmar vermelho em `main`.
3. Implementar fix mínimo; rodar a red spec até verde.
4. Verificar baseline: rodar suite vizinha em `main` para confirmar "no new failures".
5. Adicionar `Fixes #N` / `Closes #N` ao PR body; listar defeitos adjacentes em "Adjacent issues".
6. Para bugs visíveis: preparar cenário de verificação humana com dois runtimes namespaced.
7. Rodar `pnpm guard` + `pnpm typecheck` + pacote-scoped tests/builds.
8. Abrir PR seguindo `.github/pull_request_template.md` com Surface area correto.

## Hand-off Notes

No PR (1) cite a issue, (2) cole o output red→green da spec, (3) detalhe baseline check, (4) liste adjacent issues abertos, (5) anexe screenshots para bugs UI. Faça hand-off para `@code-reviewer` (lane apropriada) e para `@test-writer` se a área precisar de cobertura adicional além da red spec.
