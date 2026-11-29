---
type: skill
name: Bug Investigation
description: Investigate bugs systematically and perform root cause analysis. Use when Investigating reported bugs, Diagnosing unexpected behavior, or Finding the root cause of issues
skillSlug: bug-investigation
phases: [E, V]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill quando houver comportamento inesperado em qualquer superfície do Open Design e for hora de transformar o sintoma em uma falha reproduzível antes de tocar no código-fonte. Casos típicos:

- Issue aberta contra `apps/web`, `apps/daemon`, `apps/desktop` ou `apps/packaged` relatando regressão visível.
- Sintoma em fluxo de chat (stream-json, AskUserQuestion, TodoWrite, `tool_result`).
- Comportamento divergente entre dois namespaces do `tools-dev` rodando em paralelo.
- Falha intermitente em CI, especialmente em `e2e/tests/` ou `e2e/specs/`.
- Regressão em build empacotado (`tools-pack`), updater (canal beta/preview/stable) ou no `od://` entry glue do `apps/packaged`.
- Suspeita de violação de invariante em sidecar (stamp, namespace, paths sob `.tmp/<source>/<namespace>/`).

Não use para investigação de performance pura (existe trilha própria) nem para discussões de design ainda sem reprodutor — abra discussão primeiro.

## Instructions

Siga a "Bug follow-up workflow" do `AGENTS.md` como playbook padrão. A ordem importa:

1. **Lidere com uma red spec.** Codifique o bug como teste falsificável que vai vermelho **antes** de qualquer mudança no código-fonte. Se a red spec não couber barata, é sinal para reescopar antes de empurrar adivinhação.
2. **Escolha a camada mais barata que enxerga o sintoma.** Ordem de preferência:
   - e2e Vitest na fronteira HTTP do daemon (`e2e/tests/...`).
   - Vitest da própria app (`apps/<app>/tests/`).
   - Playwright UI em `e2e/ui/...`.
   - Harness nativo (desktop/packaged) somente quando as camadas acima não conseguem ver o sintoma.
3. **Reproduza com isolamento real.** Para bugs envolvendo daemon/web, suba dois namespaces concorrentes via `pnpm tools-dev run web --daemon-port <a> --web-port <b>` e `--daemon-port <c> --web-port <d>` — um na branch `main`, outro na sua branch de hipótese — para confirmar buggy-vs-fix.
4. **Colete sinais antes de hipotetizar.** Comandos canônicos:
   - `pnpm tools-dev logs --namespace <name> --json`
   - `pnpm tools-dev inspect desktop status --json`
   - `gh issue view <N>` e `gh pr view <N> --json statusCheckRollup`
   - `git log --oneline -- <arquivo>` para identificar PR introdutor.
5. **Mantenha o escopo da spec.** Defeitos adjacentes descobertos durante a investigação vão para um follow-up: nova red spec, novo PR. Liste-os na seção "Adjacent issues" do PR atual.
6. **Faça a correção ler como invariante.** Prefira um helper nomeado cujo docblock descreve o que precisa valer, em vez de um `if` decorado com comentários de histórico ("isto foi adicionado porque..."). O call-site precisa ler como intenção.
7. **Diff contra a baseline.** Se suítes vizinhas já estavam vermelhas em `main`, faça `git stash` ou checkout de `main` e reexecute antes de declarar "não causei regressão nova".
8. **Encene verificação humana para bugs visíveis.** UI, animação, condição de corrida, comportamento packaged — verde de teste sozinho não é aceite. Suba o comparativo buggy-vs-fix e popule dados só via APIs HTTP de produção; backdoors em código de teste invalidam a verificação.
9. **Linke a issue no corpo do PR.** Use `Fixes #N` / `Closes #N` / `Resolves #N` para fechar no merge e habilitar a busca reversa via `gh issue view N --json closedByPullRequestsReferences` → `git tag --contains <sha>`.

## Examples

**Worked example canônico** do `AGENTS.md`: `e2e/tests/dialog/stop-reconciles-message.test.ts` (issue #135). Loop completo: red e2e spec → fix → green. Use como modelo de tom e granularidade.

**Mapa de reprodução típico (chat stream-json):**

```bash
# 1. Subir baseline buggy em main
git checkout main
pnpm tools-dev run web --daemon-port 17456 --web-port 17573

# 2. Em outra aba, branch da fix
git checkout fix/issue-XXX
pnpm tools-dev run web --daemon-port 17556 --web-port 17673

# 3. Red spec apontando para o daemon (fronteira HTTP, camada mais barata)
# e2e/tests/runs/tool-result-not-truncated.test.ts
import { describe, it, expect } from 'vitest';
import { startDaemon } from '../helpers/daemon';

describe('runs: tool_result delivery after AskUserQuestion', () => {
  it('does not close stdin while pendingHostAnswers is non-empty', async () => {
    const daemon = await startDaemon();
    const run = await daemon.startRun({ /* prompt que dispara AskUserQuestion */ });
    await daemon.submitToolResult(run.id, { toolUseId: 'foo', content: '...' });
    const turn = await run.nextTurnEnd();
    expect(turn.stopReason).not.toBe('tool_use');   // red em main
    expect(run.stdinOpen).toBe(false);              // só fecha quando set vazia + non tool_use
  });
});
```

**PR body conforme template:**

```markdown
Fixes #135

## Why
Stop button durante stream-json deixava a mensagem do assistant em estado órfão. Apareceu testando reattach em dois namespaces locais.

## Bug fix verification
- Test path: e2e/tests/dialog/stop-reconciles-message.test.ts
- Red on main? yes
- Green on branch? yes
```

## Guidelines

- **Red spec antes de fix** é a regra dura — sem ela, o PR vira candidato a block per `docs/code-review-guidelines.md §5.1`.
- **Camada mais barata primeiro.** Subir Playwright para investigar bug de DTO é desperdício; Vitest HTTP é o seu padrão.
- **`src/` é source-only.** Não crie `*.test.ts` dentro de `apps/<app>/src/` — testes ficam em `apps/<app>/tests/` (sibling). Playwright UI fica em `e2e/ui/`.
- **Sem backdoor em test code.** Se a verificação humana depende de seed via `db.exec(...)` em teste, a verificação está fake — popule via API HTTP.
- **Stamps do sidecar têm 5 campos.** Bugs em namespace/IPC quase sempre são violação dessa invariante; valide via `packages/sidecar-proto`.
- **Logs sob `.tmp/tools-dev/<namespace>/`.** Se você vê log em outro path, há regressão de path-resolution.
- **Nunca commit `Co-authored-by`** (política explícita em "Git commit policy" do `AGENTS.md`).
- **Não abuse de `git bisect`** em bugs de UX — geralmente um `git log` em um arquivo central da feature acha o PR introdutor em segundos.

## Resource Strategy

- `scripts/` para reprodutores determinísticos quando o bug envolve sequência longa (ex.: gerar duas runs concorrentes em namespaces distintos).
- `references/` para tabelas grandes (ex.: matriz de `stop_reason` × `pendingHostAnswers` × `stdinOpen`).
- `assets/` raramente — só se o reprodutor consumir fixture binário (screenshot esperado, áudio).
- Mantenha o `SKILL.md` como fonte primária; link cruzado para `e2e/AGENTS.md` em vez de duplicar.
