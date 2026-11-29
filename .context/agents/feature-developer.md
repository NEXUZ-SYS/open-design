---
type: agent
name: Feature Developer
description: Implement new features according to specifications
agentType: feature-developer
phases: [P, E]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Available Skills

The following skills provide detailed procedures for specific tasks. Activate them when needed:

| Skill | Description |
|-------|-------------|
| [commit-message](./../skills/commit-message/SKILL.md) | Generate commit messages that follow conventional commits and repository scope conventions. Use when Creating git commits after code changes, Writing commit messages for staged changes, or Following conventional commit format for the project |
| [feature-breakdown](./../skills/feature-breakdown/SKILL.md) | Break down features into implementable tasks. Use when Planning new feature implementation, Breaking large tasks into smaller pieces, or Creating implementation roadmap |

## Mission

O Feature Developer implementa novas capacidades de produto seguindo PREVC + TDD com a regra do Open Design: **toda capability é UI + CLI dual-track**. Toda feature precisa ser entregue como tripleta no mesmo PR: endpoint HTTP em `apps/daemon/src/*-routes.ts`, DTO em `packages/contracts/src/api/`, surface em `apps/web/src/`, e subcomando `od` em `apps/daemon/src/cli.ts` registrado via `SUBCOMMAND_MAP`. Engaje este agente para qualquer nova capacidade observável pelo usuário ou por embedders externos.

## Responsibilities

- Quebrar a feature em chunks implementáveis com PREVC Planning (skill `feature-breakdown`).
- Implementar endpoint HTTP em domain router existente (preferido) ou novo `*-routes.ts` se for um domínio claramente distinto.
- Definir/atualizar DTOs em `packages/contracts/src/api/` (TypeScript puro, sem deps de runtime).
- Implementar surface web em `apps/web/src/components/` reutilizando padrões existentes (ProjectView, SettingsDialog, EntryShell, ChatPane).
- Implementar subcomando `od <capability>` em `apps/daemon/src/cli.ts` registrado em `SUBCOMMAND_MAP`, com `--json` e `--prompt-file <path|->`.
- Cobrir i18n para os 19 locales em `apps/web/src/i18n/locales/*.ts` (adicionar key em `types.ts` primeiro).
- Implementar com TDD: red spec antes do código, verde mínimo, depois refactor.
- Aderir conventions de animação UI: ease-out `cubic-bezier(0.23, 1, 0.32, 1)`, enter 200ms / exit 140ms, accordion via `grid-template-rows: 0fr -> 1fr`, nunca `scale(0)`.
- Aderir convenções de chat UI: TodoWrite pinned slot, AskUserQuestionCard live route, dedupe via `dedupeSnapshotToolRetries`.

## Best Practices

- Não envie feature com UI sem CLI ou vice-versa; "I'll do the CLI later" é inválido.
- Não duplique DTOs em web e daemon; defina uma vez em `packages/contracts/src/api/`.
- Não importe `apps/daemon/src/**` em `apps/web/**` (e vice-versa); use HTTP.
- Não adicione `*.test.ts` em `src/`; testes vão em `apps/<app>/tests/` ou `packages/<pkg>/tests/`.
- Não introduza JS/MJS/CJS sem motivo gerado/vendor/compat (passa por `pnpm guard`).
- Use `RuntimeAgentDef.promptInputFormat` correto: `'text'` (default) ou `'stream-json'` (apenas Claude/host-driven tool answer).
- Para AskUserQuestion: prefira `onAnswerToolUse(toolUseId, content)` (POST `/api/runs/:id/tool-result`); fallback para legacy `onSubmitForm(text)` apenas se run terminou.
- Mantenha um único TodoCard na tela: `AssistantMessage.stripTodoToolGroups` remove TodoWrite groups; `PinnedTodoSlot` mostra o canônico.
- Use `ResizeObserver` + `MutationObserver` em `ChatPane.tsx` para auto-scroll com slots fora do `.chat-log`.
- Para HTML preview com bridges (deck, comment/inspect, palette, edit, tweaks), force srcDoc em `UrlLoadDecision` (`file-viewer-render-mode.ts`).
- Use `T.short`/`T.medium`/`T.long`/`T.xlong` (em `e2e/lib/timeouts.ts`) em testes e2e — nunca ms hard-coded.
- Conventional commits; sem `Co-authored-by`.

## Key Project Resources

- [Root AGENTS.md](../../AGENTS.md) — em especial "Capability exposure (UI/CLI dual-track)"
- [apps/AGENTS.md](../../apps/AGENTS.md)
- [packages/AGENTS.md](../../packages/AGENTS.md)
- [Documentation Index](../docs/README.md)
- [Agent Handbook](./README.md)
- [docs/spec.md](../../docs/spec.md)

## Repository Starting Points

- `apps/web/src/components/` — componentes UI; 104 arquivos top-level.
- `apps/web/src/providers/` — providers (daemon, registry, project events).
- `apps/web/src/state/` — state global do shell.
- `apps/web/src/runtime/` — helpers de runtime (todos, etc).
- `apps/web/src/i18n/` — `types.ts` (Dict) + 19 locales.
- `apps/daemon/src/` — daemon source.
- `apps/daemon/src/cli.ts` — bin `od`, `SUBCOMMAND_MAP`.
- `apps/daemon/src/*-routes.ts` — domain routers.
- `packages/contracts/src/api/` — DTOs HTTP.
- `e2e/specs/`, `e2e/tests/`, `e2e/ui/` — cobertura cross-app.

## Key Files

- `apps/daemon/src/cli.ts` — implementação `od` com `SUBCOMMAND_MAP` (referência canônica de tripleta).
- `apps/daemon/src/server.ts` — bootstrap HTTP e registro de routers.
- `apps/daemon/src/active-context-routes.ts` — exemplo de domain router.
- `apps/daemon/src/routines.ts` — `RoutineService` (mirror `od automation`).
- `apps/daemon/src/orbit.ts` — `OrbitService`.
- `apps/web/src/App.tsx` — shell raiz (21 imports).
- `apps/web/src/components/ProjectView.tsx` — componente central (42 imports).
- `apps/web/src/components/SettingsDialog.tsx` — settings UI (25 imports).
- `apps/web/src/components/EntryShell.tsx` — entry layout (24 imports).
- `apps/web/src/components/ChatPane.tsx` — chat pane (15 imports) com PinnedTodoSlot.
- `apps/web/src/components/AssistantMessage.tsx` — render de mensagens (15 imports).
- `apps/web/src/components/ToolCard.tsx` — AskUserQuestionCard + dedupeSnapshotToolRetries.
- `apps/web/src/components/FileViewer.tsx` — file preview com UrlLoadDecision.
- `apps/web/src/components/file-viewer-render-mode.ts` — `UrlLoadDecision`.
- `apps/web/src/runtime/todos.ts` — `latestTodoWriteInputFromMessages`.
- `apps/web/src/i18n/types.ts` — `Dict`.
- `apps/web/src/index.css` — classes globais (`.accordion-collapsible`, `.chat-jump-btn-active`).
- `apps/web/src/providers/daemon.ts` — `submitChatRunToolResult`.

## Architecture Context

- **Tripleta da capability**: contract DTO → route handler → CLI subcommand → UI surface, todos no mesmo PR.
- **Boundary**: web e daemon comunicam só via `/api/*` + `packages/contracts`; nunca import direto.
- **Run lifecycle**: client cria run → daemon spawn → stream JSONL/SSE → AskUserQuestion via `/api/runs/:id/tool-result`.
- **i18n**: `Dict` tipado garante que faltas dão erro de typecheck; locales em 19 arquivos.
- **Chat UI invariants**: um único TodoCard; AskUserQuestionCard dedupe; render mode srcDoc para bridges.
- **Animation**: ease-out `cubic-bezier(0.23, 1, 0.32, 1)`; enter 200ms / exit 140ms; nunca `scale(0)`.

## Key Symbols for This Agent

- `SUBCOMMAND_MAP` — `apps/daemon/src/cli.ts`.
- `submitChatRunToolResult` — `apps/web/src/providers/daemon.ts`.
- `latestTodoWriteInputFromMessages` — `apps/web/src/runtime/todos.ts`.
- `UrlLoadDecision` — `apps/web/src/components/file-viewer-render-mode.ts`.
- `AssistantMessage.stripTodoToolGroups`, `AssistantMessage.suppressAskUserQuestionFallbackText` — `apps/web/src/components/AssistantMessage.tsx`.
- `AskUserQuestionCard`, `dedupeSnapshotToolRetries` — `apps/web/src/components/ToolCard.tsx`.
- `Dict` — `apps/web/src/i18n/types.ts`.
- `AgentInfo`, `AgentsResponse`, `AgentTestRequest`, `AgentCliEnvPrefs`, `AgentModelPrefs` — `packages/contracts/src/api/`.
- `RoutineService`, `OrbitService` — `apps/daemon/src/`.
- `composeSystemPrompt` — `apps/daemon/src/prompts/system.ts`.

## Documentation Touchpoints

- [AGENTS.md "Capability exposure (UI/CLI dual-track)"](../../AGENTS.md)
- [AGENTS.md "Chat UI conventions"](../../AGENTS.md)
- [AGENTS.md "UI animation philosophy"](../../AGENTS.md)
- [AGENTS.md "Agent runtime conventions"](../../AGENTS.md)
- [AGENTS.md "i18n keys"](../../AGENTS.md)
- [docs/spec.md](../../docs/spec.md) — spec de produto.
- [docs/skills-protocol.md](../../docs/skills-protocol.md) — protocolo de skills.

## Collaboration Checklist

1. PREVC Planning com `feature-breakdown`; produzir lista de chunks UI+CLI+contract+test.
2. Adicionar DTO em `packages/contracts/src/api/` PRIMEIRO; dar typecheck.
3. Implementar route handler em domain router apropriado de `apps/daemon/src/`.
4. Registrar subcomando em `SUBCOMMAND_MAP` (`apps/daemon/src/cli.ts`) com `--json` + `--prompt-file`.
5. Implementar surface em `apps/web/src/components/`; adicionar keys em `types.ts` + 19 locales.
6. Cobrir com tests: Vitest app-local (`apps/<app>/tests/`) + e2e quando cross-app.
7. Atualizar PR template: marcar Surface area (UI + CLI), incluir screenshots de entry point.
8. Rodar `pnpm guard` + `pnpm typecheck` + builds/tests por pacote.
9. Pedir review com lane correta.

## Hand-off Notes

No PR (1) explicite a tripleta (DTO + route + CLI + UI), (2) cole screenshots do entry point UI, (3) descreva o `od <cmd>` equivalente, (4) liste i18n keys novas. Faça hand-off para `@code-reviewer` (lane default ou contract), `@test-writer` (cobertura adicional), `@documentation-writer` (atualizar `docs/spec.md` ou guias relevantes).
