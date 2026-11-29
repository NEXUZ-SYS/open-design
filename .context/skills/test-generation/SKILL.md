---
type: skill
name: Test Generation
description: Generate comprehensive test cases for code. Use when Writing tests for new functionality, Adding tests for bug fixes (regression tests), or Improving test coverage for existing code
skillSlug: test-generation
phases: [E, V]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill ao gerar/expandir testes no Open Design. Casos típicos:

- Red spec para bug-fix (precedência obrigatória pelo "Bug follow-up workflow" do `AGENTS.md`).
- Cobertura para nova capacidade tocando `apps/web`, `apps/daemon`, `apps/desktop`, `apps/packaged`, `apps/landing-page`, `packages/*`, `tools/*`.
- Cross-app/cross-runtime smoke em `e2e/tests/`.
- Playwright UI automation em `e2e/ui/`.
- PR/release smoke em `e2e/specs/`.
- Cobertura de skill nova / design system carregando via daemon HTTP.

Não use para validar config de CI (não é teste do produto). Não adicione `*.test.ts` dentro de `src/` — é forbidden surface.

## Instructions

1. **Layout obrigatório.**
   - **`apps/<app>/tests/`**, **`packages/<pkg>/tests/`**, **`tools/<tool>/tests/`** — siblings de `src/`. **NUNCA** dentro de `src/`.
   - **`e2e/tests/`** — cross-boundary e Vitest na fronteira HTTP do daemon.
   - **`e2e/ui/`** — Playwright UI automation.
   - **`e2e/specs/`** — PR/release smoke.
   - **`e2e/resources/`** — fixtures de e2e.
2. **Escolha a camada mais barata que enxerga o sintoma.** Ordem do `AGENTS.md`:
   - **e2e Vitest na fronteira HTTP do daemon** (`e2e/tests/...`).
   - **Vitest da própria app** (`apps/<app>/tests/`, `packages/<pkg>/tests/`).
   - **Playwright UI** (`e2e/ui/...`) — para DOM, animação, condições de race que Vitest não enxerga.
   - **Harness packaged/desktop** — só quando as anteriores não cobrem.
3. **Bug-fix → red spec antes.** Codifique o bug como teste falsificável. Confirme: vermelho em `main`, verde na branch. PR body preenche "Bug fix verification".
4. **Use seams reais do repo.** Não invente DOM/API que não existe:
   - Use `apps/web` shipped routes, não páginas hipotéticas.
   - Use `/api/*` do daemon (`apps/daemon/src/*-routes.ts`).
   - Use SSE union de `packages/contracts/src/api/...`.
   - Use IPC schema de `packages/sidecar-proto`.
5. **Fixtures first-party.** Per `docs/code-review-guidelines.md` §1, fixture nova:
   - Vive em `skills/`, `design-systems/`, `craft/`, `tests/` do package owner, ou `e2e/resources/`.
   - É referenciada por teste/runtime mantido.
   - PR descreve o consumer.
6. **Sem backdoor.** Não popule dados de teste via SQL/process direto se a verificação humana for de UI/feature flow — popule via API HTTP de produção. Backdoors invalidam o aceite humano.
7. **Mocks no boundary.** Mock no ponto onde o teste cruza external dependency (HTTP fetch, sistema de arquivos, IPC). Não mock por toda parte.
8. **Determinismo.**
   - Sem `Date.now()` direto — injete clock.
   - Sem `Math.random()` direto — semente.
   - Sem `setTimeout` arbitrário — use fake timers do Vitest.
   - Sem dependência de ordem de teste (sem state global mutável).
9. **Dois namespaces para isolation.** Quando o teste depende de runtime do daemon:
   ```bash
   pnpm tools-dev run web --daemon-port 17456 --web-port 17573
   ```
   `OD_DATA_DIR` deve apontar para diretório temporário do teste — Playwright usa isso para isolamento.
10. **Validate.** Comandos canônicos:
    ```bash
    pnpm --filter @open-design/web test
    pnpm --filter @open-design/daemon test
    pnpm --filter @open-design/contracts test
    # e2e (consulte e2e/AGENTS.md para comando exato)
    ```

## Examples

**Red spec na fronteira HTTP do daemon (camada mais barata):**

```ts
// e2e/tests/runs/tool-result-not-truncated.test.ts
import { describe, it, expect } from 'vitest';
import { startDaemon } from '../helpers/daemon';

describe('runs: tool_result delivery after AskUserQuestion', () => {
  it('does not close stdin while pendingHostAnswers is non-empty', async () => {
    const daemon = await startDaemon({ dataDir: process.env.TEST_OD_DATA_DIR });
    const run = await daemon.startRun({ /* prompt que dispara AskUserQuestion */ });

    await daemon.submitToolResult(run.id, { toolUseId: 'q-1', content: 'option-a' });
    const turn = await run.nextTurnEnd();

    expect(turn.stopReason).not.toBe('tool_use');
    expect(run.stdinOpen).toBe(false);
  });
});
```

**Vitest app-local (boundary interno):**

```ts
// apps/web/tests/runtime/todos.test.ts
import { describe, it, expect } from 'vitest';
import { latestTodoWriteInputFromMessages } from '@/runtime/todos';

describe('latestTodoWriteInputFromMessages', () => {
  it('returns the most recent TodoWrite snapshot', () => {
    const messages = [
      { role: 'assistant', content: [{ type: 'tool_use', name: 'TodoWrite', input: { todos: ['a'] } }] },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'TodoWrite', input: { todos: ['a', 'b'] } }] },
    ];
    expect(latestTodoWriteInputFromMessages(messages)).toEqual({ todos: ['a', 'b'] });
  });
});
```

**Playwright UI (só quando Vitest não enxerga o sintoma):**

```ts
// e2e/ui/chat/stop-reconciles-message.spec.ts
import { test, expect } from '@playwright/test';

test('stop button reconciles assistant message', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('composer').fill('hi');
  await page.getByTestId('send').click();
  await page.getByTestId('stop').click();
  await expect(page.getByTestId('assistant-bubble').last()).not.toHaveAttribute('data-orphan', 'true');
});
```

**Worked example canônico** (`AGENTS.md`): `e2e/tests/dialog/stop-reconciles-message.test.ts` (issue #135).

**ANTIPADRÕES (block no review):**

```ts
// apps/web/src/components/Foo.test.tsx
// FORBIDDEN — testes vão em apps/web/tests/, nunca em src/.

// e2e/tests/quranic-app/dashboard.test.ts
// FORBIDDEN — DOM/API "#dashboard" não existe neste repo (domain-app smuggling).

expect(count + exerciseCount).toBeGreaterThanOrEqual(0);
// FORBIDDEN — tautological assertion, viola §1 Product relevance test.
```

## Guidelines

- **`src/` é source-only.** Sem `*.test.ts` dentro.
- **Vitest é o default**; Playwright em `e2e/ui/`.
- **Camada mais barata primeiro** — Vitest HTTP > Vitest app-local > Playwright > native harness.
- **Red spec antes do fix.** Sem isso, bug-fix PR vira candidato a block.
- **Sem backdoors em test code** — popule via API HTTP de produção.
- **Fixtures first-party** vivem em `skills/`, `design-systems/`, `craft/`, `tests/` ou `e2e/resources/`, referenciadas por teste mantido.
- **Sem assertions tautológicas** — testes precisam de sinal real.
- **Sem testes apontando para DOM/API inexistente** (`#dashboard` de domain-app smuggling).
- **`OD_DATA_DIR` isola runtime** — testes Playwright usam essa flag para evitar contaminação.
- **Stamps sidecar 5 campos** em testes de runtime.
- **Sem alias raiz proibido** — `pnpm test`/`pnpm build` na raiz não existem; use `pnpm --filter @open-design/<pkg> test`.
- **Sem `Co-authored-by`** em commits de teste.
- **`e2e/specs/` é só PR/release smoke** — não fure feature-depth ali; profundidade vai em `e2e/tests/`.

## Resource Strategy

- `scripts/` para helpers determinísticos (ex.: starter de daemon com `OD_DATA_DIR` temporário).
- `references/` para tabela "sintoma → camada de teste recomendada".
- `assets/` raramente.
- Link cruzado para `e2e/AGENTS.md` em vez de duplicar pyramid rules.
