---
type: skill
name: Refactoring
description: Refactor code safely with a step-by-step approach. Use when Improving code structure without changing behavior, Reducing code duplication, or Simplifying complex logic
skillSlug: refactoring
phases: [E]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill ao reestruturar código no Open Design sem mudar comportamento observável. Casos típicos:

- Extrair helper para invariante repetida (ex.: tracking de `pendingHostAnswers` em `apps/daemon/src/server.ts`).
- Mover DTO duplicado entre `apps/web` e `apps/daemon` para `packages/contracts`.
- Consolidar primitivas de sidecar/process em `packages/sidecar`, `packages/sidecar-proto`, `packages/platform`.
- Substituir `if`-guard "history-comment" por helper nomeado cujo docblock descreve a invariante.
- Reorganizar `apps/web/src/components/...` mantendo o mesmo public seam.

Não use para mudanças que alteram contrato HTTP/SSE/IPC, schema persistido, ou behavior visível ao usuário (essas vão por `api-design` + `feature-breakdown`).

## Instructions

1. **Garanta cobertura verde primeiro.** Refactor sem teste é mudança comportamental disfarçada. Comandos base:
   - `pnpm --filter @open-design/<pkg> test` para a área afetada.
   - `e2e/tests/` quando o refactor cruza fronteira HTTP do daemon.
2. **Defina o que NÃO muda.** Liste explicitamente:
   - Public exports do package.
   - Shape de DTO em `packages/contracts`.
   - HTTP routes, eventos SSE, IPC messages.
   - Stamps do sidecar (5 campos: `app`, `mode`, `namespace`, `ipc`, `source`).
   - Paths de runtime files (`<project-root>/.tmp/<source>/<namespace>/...`).
3. **Respeite boundaries.** Refactor não é desculpa para violar `docs/code-review-guidelines.md §2`:
   - **Sem** restaurar `apps/nextjs` ou `packages/shared`.
   - **Sem** import cruzado privado (`apps/web/**` não importa `apps/daemon/src/**`).
   - **Sem** mover shape compartilhada para fora de `packages/contracts`.
   - **Sem** vazar Next/Express/Node FS/SQLite/browser deps para `packages/contracts`.
   - **Sem** lógica de app conhecendo conceitos de sidecar (namespace, IPC, stamp, source).
   - **Sem** mexer em hand-built sidecar stamps fora de package primitives.
4. **Step pequeno, commit frequente.** Um tipo de refactor por commit:
   - "extract function"
   - "move file"
   - "rename symbol"
   - "inline helper"
   Cada step roda `pnpm guard` + `pnpm typecheck` + suite afetada.
5. **Helper nomeado > if-guard com history.** Per `AGENTS.md` "Bug follow-up workflow", a correção precisa ler como invariante. Refactor segue a mesma estética: o call-site lê como intenção.
6. **Mantenha snapshots/screenshots quando relevante.** Se refactor toca `apps/web/src/components/...` com testes de snapshot, atualize-os no mesmo commit.
7. **i18n preservada.** Não derrube chave de tradução sem remover o uso em todas as 18 locales — `typecheck` falha se `Dict` ficar inconsistente.
8. **Sem mudança de scope no PR.** Refactor + feature + bump de dep = três PRs (regra `CONTRIBUTING.md`).
9. **Valide ao final.**
   ```bash
   pnpm guard
   pnpm typecheck
   pnpm --filter @open-design/<pkg> test
   pnpm --filter @open-design/<pkg> build
   # Se tocar runtime/log/namespace, e2e dois namespaces concorrentes:
   pnpm tools-dev run web --daemon-port 17456 --web-port 17573
   pnpm tools-dev logs --namespace <name> --json
   ```

## Examples

**Extract helper preservando invariante (`pendingHostAnswers`):**

```ts
// Antes — apps/daemon/src/server.ts
if (event.type === 'turn_end' && run.pendingHostAnswers.size === 0 && event.stopReason !== 'tool_use') {
  // close stdin
}

// Depois — helper nomeado descrevendo a invariante
function shouldCloseStdin(run: Run, event: TurnEnd): boolean {
  return run.pendingHostAnswers.size === 0 && event.stopReason !== 'tool_use';
}

if (event.type === 'turn_end' && shouldCloseStdin(run, event)) {
  // close stdin
}
```

Mesmo behavior; call-site lê como intenção; docblock pode descrever a invariante ("stdin só fecha quando nenhum host-answer está pendente e o turno encerrou fora de tool_use").

**Move shape duplicado para `packages/contracts`:**

```ts
// Antes — apps/web/src/lib/runs-api.ts
interface SubmitToolResultRequest { toolUseId: string; content: string; isError?: boolean }

// Antes — apps/daemon/src/runs-routes.ts
interface SubmitToolResultRequest { toolUseId: string; content: string; isError?: boolean }

// Depois — packages/contracts/src/api/runs.ts
export interface SubmitToolResultRequest { toolUseId: string; content: string; isError?: boolean }

// web e daemon agora importam do contrato; shape único de verdade.
```

**Antipadrão (bloqueia review):** mover `apps/daemon/src/runs.ts` para `apps/web/src/runtime/runs.ts` "para reutilizar no front" — viola "no cross-app private imports". Promova para `packages/contracts` ou para um package compartilhado, ou exponha via HTTP API.

## Guidelines

- **Sem refactor sem teste verde.** Suite quebrando ao final do refactor = mudança comportamental escondida.
- **Um tipo de refactor por commit.** Ajuda revisão e bisect.
- **Boundaries do `AGENTS.md`/§2 do code-review-guidelines são duros.** Refactor não é argumento para cruzá-los.
- **Stamps sidecar têm 5 campos** — refactor não adiciona um sexto.
- **Paths sob `.tmp/<source>/<namespace>/`** preservados.
- **`packages/contracts` puro TypeScript** — não vaze deps de Node/browser/Express/Next/SQLite/sidecar.
- **Sem `Co-authored-by`** em commits de refactor.
- **Helper > if-guard** com comentário de história.
- **Title imperativo + scope:** `refactor(daemon): extract shouldCloseStdin helper`, não "refactored stuff".
- **Marque "None — internal refactor"** no Surface area quando refactor for puramente interno; se cruza public seam, marque a caixa adequada.
- **`pnpm install` quando manifesto muda.** Refactor que move package boundaries pede reinstall.

## Resource Strategy

- `scripts/` para automação determinística (ex.: codemod de import path).
- `references/` para checklist de "o que NÃO muda" por categoria de refactor.
- `assets/` raramente.
- Link cruzado para `docs/code-review-guidelines.md §3` (ownership) em vez de duplicar.
