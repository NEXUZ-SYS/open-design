---
type: skill
name: Code Review
description: Review code quality, patterns, and best practices. Use when Reviewing code changes for quality, Checking adherence to coding standards, or Identifying potential bugs or issues
skillSlug: code-review
phases: [R, V]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill ao revisar mudanças em qualquer área owned do Open Design — antes de aprovar, bloquear ou pedir split. Casos típicos:

- PR aberto contra `apps/web`, `apps/daemon`, `apps/desktop`, `apps/packaged`, `apps/landing-page`.
- PR tocando `packages/contracts`, `packages/sidecar-proto`, `packages/sidecar`, `packages/platform`.
- PR sob `tools/dev`, `tools/pack`, `tools/pr`, `tools/serve` ou `e2e/`.
- Adição/alteração em `skills/`, `design-systems/`, `design-templates/` ou `craft/`.
- Mudanças em governança: `AGENTS.md` (raiz ou por diretório), `docs/`, `CONTRIBUTING.md`.

Não use para self-review pré-push (use a skill `pr-review` que cobre o template e o checklist autoral) — code-review aqui é a perspectiva do reviewer.

## Instructions

Use o `docs/code-review-guidelines.md` como guia operacional e o `AGENTS.md` como fonte de verdade. Caminhe top-down:

1. **Product relevance test (§1).** Antes de olhar diff, confirme que o PR muda comportamento visível, requerido ou validado por uma superfície owned do Open Design. PRs com testes que apontam para DOM/API que não existem neste repo (e.g. seletores `#dashboard` de app externo) são candidatos a close maintainer-only.
2. **Forbidden surfaces (§2).** Cheque imediatamente se o PR recria algo proibido:
   - `apps/nextjs`, `packages/shared` (removidos).
   - Aliases raiz `pnpm dev|dev:all|daemon|preview|start|test|build`.
   - Imports cruzados privados (ex.: `apps/web/**` importando `apps/daemon/src/**`).
   - Shapes web/daemon fora de `packages/contracts`.
   - `packages/contracts` ganhando dep de Next/Express/Node FS/SQLite/browser.
   - Lógica de app conhecendo conceitos de sidecar (namespace, IPC, stamp).
   - Ports do daemon/web decidindo paths packaged.
3. **Ownership e scope (§3).** Identifique um dono primário; multi-area só passa se cruzar uma costura pública (HTTP API, DTO compartilhada, protocolo de sidecar, primitiva de package). Bloqueie cleanup/dependency churn empurrado junto.
4. **Lane matching (§4).** Aplique uma lane:
   - **4.1 Default** — código/test/comando.
   - **4.2 Contract & protocol** — `packages/contracts`, `packages/sidecar-proto`, schema SQLite, eventos SSE, formatos persistidos. Contract antes ou junto dos consumers.
   - **4.3 Design-system** — `design-systems/<slug>/DESIGN.md` com 9 seções, slug ASCII normalizado.
   - **4.4 Skill** — `skills/<slug>/` apoiando design work, sem novos runtime semantics.
   - **4.5 Craft** — `craft/<dimension>.md` universal, opt-in via `od.craft.requires`.
5. **Checklist por prioridade (§5).** Em ordem: correctness e impacto no usuário → boundaries → contracts & compat → secrets/runtime data → performance/operacional → maintainability.
6. **Validation proportional (§7).** Confirme que rodaram `pnpm guard`, `pnpm typecheck`, e testes/builds package-scoped do que foi tocado. Mudanças de stamp/namespace pedem dois namespaces concorrentes + `inspect eval` + `inspect screenshot` por namespace.
7. **Use `pnpm tools-pr view <num>`** para um brief factual: lane derivada, forbidden-surface flags, checklist da lane, sugestões de comando de validação. A ferramenta é estritamente factual (sem verdicts LOW/MEDIUM/HIGH) — o julgamento é seu.
8. **Comente acionável.** Cada comentário bloqueante: o problema, por que importa, e o menor fix aceitável. Sugestões opcionais marcadas como non-blocking.
9. **Aprovação só quando** correctness ok, boundaries ok, validação proporcional rodou, risco coberto por teste/type/guard/manual doc, follow-up não é necessário para correctness.

## Examples

**Comentário bloqueante por boundary violation (§5.2):**

```
Block — `apps/web/src/runtime/run-driver.ts:42` está importando
`../../../daemon/src/runs.js`. AGENTS.md proíbe imports cruzados
privados entre apps; integração web/daemon precisa passar por
`packages/contracts` + endpoint HTTP. Mover o helper para
`packages/contracts/src/runs.ts` resolve.
```

**Comentário bloqueante por contrato (§4.2):**

```
Block — você está emitindo `event: 'turn_end_v2'` direto do daemon
sem atualizar a união em `packages/contracts/src/api/events.ts`.
Per docs/code-review-guidelines.md §4.2, o contract sobe primeiro
(ou no mesmo PR). Web vai compilar contra uma união divergente.
```

**Aprovação:**

```
LGTM. Lane: default. Boundary ok (alteração contida em apps/daemon/src/runs.ts),
validação rodada (`pnpm --filter @open-design/daemon test` + `e2e/tests/dialog/...`).
Red spec foi vermelha em main e verde aqui — atende §5.1 bug-fix path.
```

**Brief factual via `tools-pr` (extrato):**

```bash
pnpm tools-pr view 1180 --json
# saída: { lane: "contract", forbidden: [], unresolvedChangesRequested: false,
#          checklist: ["contracts before consumers", "stamp 5 fields", ...] }
```

## Guidelines

- **`AGENTS.md` ganha do `docs/code-review-guidelines.md`** quando houver conflito; atualize o guia operacional na mesma PR que muda a regra autoritativa.
- **Confiar no `pnpm guard`** para regras TypeScript-first, JS allowlist, source/test placement — não duplique essas checagens em comentário humano.
- **Reject (close PR) é exclusivo de maintainer** quando o change não é salvageable na branch (alvo errado, harness alheio, DOM/API inexistentes, scripts violando lifecycle). Reviewers comuns bloqueiam.
- **Domain-specific app smuggling** (testes para apps que não são Open Design) → recomende close-with-reason citando §1 do guia.
- **First-party fixture rule** (§1) — fixture nova precisa viver em `skills/`, `design-systems/`, `craft/`, `tests/` do package owner ou `e2e/resources/`, ser referenciada por código mantido, e o PR nomear o consumer.
- **Sidecar stamps têm 5 campos** (`app`, `mode`, `namespace`, `ipc`, `source`). Stamps com 6º campo → block.
- **Logs sob `.tmp/<source>/<namespace>/`**; IPC POSIX em `/tmp/open-design/ipc/<namespace>/<app>.sock`. Path divergente → block.
- **Não restaurar `apps/nextjs` nem `packages/shared`**; refs stale também são block.
- **Sem `Co-authored-by`** em commits (política raiz). Bloqueie se aparecer.

## Resource Strategy

- `scripts/` se você criar um helper determinístico (ex.: extrator de lane de uma branch local) — mas geralmente delegue ao `pnpm tools-pr`.
- `references/` para tabelas longas (matriz lane × forbidden surfaces × validação esperada).
- `assets/` quase nunca.
- Link cruzado para `tools/pr/AGENTS.md` em vez de duplicar tag dictionary.
