---
type: agent
name: Frontend Specialist
description: Design and implement user interfaces
agentType: frontend-specialist
phases: [P, E]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Mission

O Frontend Specialist é responsável por `apps/web` (Next.js 16 App Router + React 18) e por toda a camada UI do Open Design. Engaje este agente para componentes do shell (ProjectView, SettingsDialog, EntryShell, ChatPane, AssistantMessage, FileViewer), estado/runtime, i18n nos 19 locales, animações conforme a filosofia documentada em `AGENTS.md`, e integração com o daemon via providers HTTP/SSE. O agente também cobre `apps/landing-page` (Next.js público) quando aplicável.

## Responsibilities

- Implementar componentes em `apps/web/src/components/` seguindo padrões existentes; reusar Provider context (`apps/web/src/providers/`) em vez de chamar `fetch` direto.
- Aderir às chat UI conventions: TodoWrite pinned slot único, AskUserQuestionCard com live route preferencial (`onAnswerToolUse`), dedupe via `dedupeSnapshotToolRetries`, render mode srcDoc para bridges.
- Aderir à UI animation philosophy: ease-out `cubic-bezier(0.23, 1, 0.32, 1)`, enter ≈200ms / exit ≈140ms, accordion via `grid-template-rows: 0fr -> 1fr`, nunca `transform: scale(0)`.
- Manter elementos condicionais mountados com CSS class toggle (`.chat-jump-btn-active`) em vez de unmount.
- Cobrir i18n: adicionar key em `apps/web/src/i18n/types.ts` PRIMEIRO; depois traduzir nos 19 locales.
- Consumir DTOs apenas via `packages/contracts/src/api/`; nunca importar `apps/daemon/src/**`.
- Aderir ao web rewrite: `apps/web/next.config.ts` redireciona `/api/*`, `/artifacts/*`, `/frames/*` para `OD_PORT` em desenvolvimento.
- Validar via `apps/web/tests/` (Vitest jsdom) e `e2e/ui/` (Playwright flat) — nunca colocar tests em `src/`.

## Best Practices

- Use ResizeObserver/MutationObserver corretamente em `ChatPane.tsx` quando slots ficam fora do `.chat-log` (ex.: `PinnedTodoSlot`).
- Para HTML preview com bridges (deck, comment/inspect selection, palette, edit, tweaks), passe disqualifier em `UrlLoadDecision` para forçar srcDoc.
- Tanto iframes ficam mounted; toggle CSS visibility para evitar reload flash; mantenha `iframeRef.current` alinhado via `useEffect`.
- Receive filters: aceite `isOurIframe(ev.source)` para mensagens de ambos; signais active-only (ex.: `od:tweaks-available`) re-checam `ev.source === iframeRef.current?.contentWindow`.
- `AskUserQuestionCard`: live POST `/api/runs/:id/tool-result` via `onAnswerToolUse`; fallback `onSubmitForm(text)` apenas se run encerrou. Persistir chips selecionados a partir do `tool_result.content`.
- Não duplique TodoWrite na tela: `AssistantMessage.stripTodoToolGroups` remove tool groups; `PinnedTodoSlot` mostra o canônico.
- TodoCard count: completed + in_progress (1/4 = "um em curso", não "zero feitos").
- Dismissal do TodoCard é keyed em snapshot JSON; fresh TodoWrite reabre.
- Não importe `apps/daemon/src/**`; conversa com daemon passa por `apps/web/src/providers/daemon.ts`.
- Use Tailwind/CSS classes existentes; respeite `apps/web/src/index.css` (`.accordion-collapsible`, `.accordion-collapsible-inner`).

## Key Project Resources

- [Root AGENTS.md](../../AGENTS.md) — em especial "Chat UI conventions", "UI animation philosophy", "i18n keys"
- [apps/AGENTS.md](../../apps/AGENTS.md)
- [Documentation Index](../docs/README.md)
- [Agent Handbook](./README.md)
- [docs/atoms.md](../../docs/atoms.md) — átomos visuais.

## Repository Starting Points

- `apps/web/app/` — App Router entrypoints.
- `apps/web/src/App.tsx` — shell raiz client-side.
- `apps/web/src/components/` — 104 componentes top-level.
- `apps/web/src/providers/` — daemon, registry, project events.
- `apps/web/src/state/` — state global do shell (`projects`, etc).
- `apps/web/src/runtime/` — helpers de runtime (todos, etc).
- `apps/web/src/hooks/` — hooks compartilhados.
- `apps/web/src/i18n/` — `types.ts` + 19 locales.
- `apps/web/src/index.css` — estilos globais.
- `apps/web/src/lib/`, `apps/web/src/utils/` — utilitários.
- `apps/web/src/artifacts/` — renderer-registry.
- `apps/web/src/media/` — media helpers.
- `apps/web/src/comments.ts`, `apps/web/src/edit-mode/` — features de edição.
- `apps/web/tests/` — Vitest jsdom.
- `e2e/ui/` — Playwright flat.
- `apps/landing-page/` — site público.

## Key Files

- `apps/web/src/App.tsx` — shell raiz (21 imports).
- `apps/web/src/components/ProjectView.tsx` — componente central (42 imports).
- `apps/web/src/components/SettingsDialog.tsx` — settings UI; `AgentRefreshOptions`, `agentRefreshOptionsForConfig` (25 imports).
- `apps/web/src/components/EntryShell.tsx` — entry layout (24 imports).
- `apps/web/src/components/ChatPane.tsx` — chat pane com `PinnedTodoSlot` (15 imports).
- `apps/web/src/components/AssistantMessage.tsx` — render de mensagens; `stripTodoToolGroups`, `suppressAskUserQuestionFallbackText` (15 imports).
- `apps/web/src/components/ToolCard.tsx` — `AskUserQuestionCard`, `dedupeSnapshotToolRetries`.
- `apps/web/src/components/FileViewer.tsx` — preview com srcDoc/URL toggle (19 imports).
- `apps/web/src/components/file-viewer-render-mode.ts` — `UrlLoadDecision`.
- `apps/web/src/components/ChatComposer.tsx` — composer.
- `apps/web/src/components/HomeView.tsx` — home view.
- `apps/web/src/components/FileWorkspace.tsx` — workspace.
- `apps/web/src/components/DesignSystemFlow.tsx`, `DesignFilesPanel.tsx` — design system surfaces.
- `apps/web/src/providers/daemon.ts` — `submitChatRunToolResult` e demais helpers HTTP.
- `apps/web/src/providers/registry.ts` — `LiveArtifactRefreshError`, etc.
- `apps/web/src/runtime/todos.ts` — `latestTodoWriteInputFromMessages`.
- `apps/web/src/i18n/types.ts` — `Dict`.
- `apps/web/src/i18n/index.tsx` — `useI18n` (20 imports).
- `apps/web/src/index.css` — `.accordion-collapsible`, `.accordion-collapsible-inner`, `.chat-jump-btn-active`.
- `apps/web/next.config.ts` — rewrites para `OD_PORT`.

## Architecture Context

- **App Router**: entry em `apps/web/app/[[...slug]]/` + `apps/web/app/desktop-pet/`; client shell em `apps/web/src/App.tsx`.
- **Providers**: state e fetch encapsulados em `apps/web/src/providers/`. UI consome via context, não chama fetch direto.
- **Stream/SSE**: project events via SSE; `MockEventSource` em `apps/web/tests/providers/project-events.test.ts` para tests.
- **Renderer registry**: `apps/web/src/artifacts/renderer-registry.ts` (`RendererRegistry`).
- **Chat invariants**: PinnedTodoSlot único, AskUserQuestionCard live route, dedupe snapshot retries.
- **File preview**: dual-iframe (srcDoc + URL) mantido mounted; `UrlLoadDecision` disqualifiers determinam qual está visível.
- **i18n**: `Dict` tipado garante typecheck; 19 locales obrigatórios.

## Key Symbols for This Agent

- `Dict` — `apps/web/src/i18n/types.ts`.
- `useI18n` (provider) — `apps/web/src/i18n/index.tsx`.
- `submitChatRunToolResult` — `apps/web/src/providers/daemon.ts`.
- `latestTodoWriteInputFromMessages` — `apps/web/src/runtime/todos.ts`.
- `UrlLoadDecision` — `apps/web/src/components/file-viewer-render-mode.ts`.
- `RendererRegistry` — `apps/web/src/artifacts/renderer-registry.ts`.
- `LiveArtifactRefreshError` — `apps/web/src/providers/registry.ts`.
- `AgentRefreshOptions`, `agentRefreshOptionsForConfig` — `apps/web/src/components/SettingsDialog.tsx`.
- `AgentIcon`, `AgentPicker` — componentes de agente.
- `agentDisplayName`, `agentModelDisplayName` — `apps/web/src/utils/agentLabels.ts`.

## Documentation Touchpoints

- [AGENTS.md "Chat UI conventions"](../../AGENTS.md).
- [AGENTS.md "UI animation philosophy"](../../AGENTS.md).
- [AGENTS.md "i18n keys"](../../AGENTS.md).
- [docs/atoms.md](../../docs/atoms.md).
- [docs/design-systems.md](../../docs/design-systems.md).
- [apps/AGENTS.md](../../apps/AGENTS.md).

## Collaboration Checklist

1. Identificar boundary: o que é client state (provider) vs server state (daemon HTTP).
2. Adicionar key em `apps/web/src/i18n/types.ts` PRIMEIRO; depois traduzir nos 19 locales.
3. Reusar componentes existentes (ProjectView, ChatPane, SettingsDialog) antes de criar novos.
4. Aderir animation philosophy e chat conventions.
5. Cobrir com `apps/web/tests/` (Vitest jsdom); Playwright apenas se renderer real é necessário.
6. Confirmar que CLI equivalente foi entregue pelo `@backend-specialist`/`@feature-developer` (tripleta).
7. Rodar `pnpm --filter @open-design/web typecheck` + `test` + `build`; `pnpm guard`.
8. Anexar screenshots de entry point no PR.

## Hand-off Notes

No PR (1) destaque mudanças em ProjectView/SettingsDialog/EntryShell se houve, (2) anexe screenshots before/after, (3) liste i18n keys novas e cobertura dos 19 locales, (4) confirme CLI equivalente. Hand-off para `@test-writer` (e2e ui) e `@code-reviewer`.
