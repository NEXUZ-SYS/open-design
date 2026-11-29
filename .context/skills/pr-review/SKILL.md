---
type: skill
name: Pr Review
description: Review pull requests against team standards and best practices. Use when Reviewing a pull request before merge, Providing feedback on proposed changes, or Validating PR meets project standards
skillSlug: pr-review
phases: [R, V]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill em três cenários no repo Open Design:

- **Autor** preparando PR para review: self-review contra o template e o checklist de boundary.
- **Reviewer** abrindo um PR para análise: walk through lane derivation e factual brief.
- **Maintainer** decidindo merge / split / close-with-reason em PR-duty.

Casos típicos:

- PR tocando `apps/*`, `packages/*`, `tools/*`, `e2e/`, `skills/`, `design-systems/`, `craft/`, `design-templates/`.
- PR alterando `AGENTS.md` (raiz ou por diretório) ou `docs/`.
- Bot-author PR (ex.: dependabot, agent automation).
- PR multi-area que precisa lane primária identificada.

Não use para code-review puro de arquivo (skill `code-review` cobre revisão fina). PR-review aqui é o nível do PR inteiro: descrição, surface area, checklist, validação, decisão.

## Instructions

### Como autor (antes de pedir review)

1. **Preencha todo o `.github/pull_request_template.md`.** Cada seção tem propósito:
   - **`Fixes #N`** (ou `Closes #N` / `Resolves #N`) — auto-close + busca reversa via `gh issue view N --json closedByPullRequestsReferences` → `git tag --contains <sha>`. Remova o bloco inteiro se o PR genuinamente não fecha issue.
   - **Why** — use case seu + dor sendo endereçada. Não é "restatement do título".
   - **What users will see** — visão do usuário, não do código ("Settings ganha campo X" e não "adicionei state hook").
   - **Surface area** — checke toda caixa que se aplica (UI, Keyboard shortcut, CLI/env var, API/contract, Extension point, i18n keys, New top-level dep, Default behavior change).
   - **Screenshots** — se UI, mostre o entry point (onde o usuário descobre), antes/depois para mudanças de behavior.
   - **Bug fix verification** — path da red spec, "Red on main? yes/no", "Green on branch? yes/no".
   - **Validation** — comandos rodados. Mínimo padrão: `pnpm guard` + `pnpm typecheck` + package-scoped tests/builds.
2. **Title format.** Imperative + scope: `add dating-web skill`, `fix daemon SSE backpressure when CLI hangs`, `docs: clarify .od layout`. Mantenha <70 chars; corpo carrega detalhes.
3. **Uma preocupação por PR.** Skill nova + refactor parser + bump dep = três PRs.
4. **Confirme dual-track UI/CLI** quando capacidade for visível ao usuário (HTTP endpoint + contract + UI + `od` subcommand no mesmo PR).
5. **Sem `Co-authored-by` em commits.**

### Como reviewer

1. **Use `pnpm tools-pr view <num>`** para o brief factual (não emite veredito LOW/MEDIUM/HIGH — só dados + citações de regra):

   ```bash
   pnpm tools-pr view 1180
   pnpm tools-pr view 1180 --json
   ```

2. **Use `pnpm tools-pr classify <num>`** para tags mecânicas — `bot-only-approval`, `needs-rebase`, `forbidden-surface`, `unlabeled`, `duplicate-title`, `non-ascii-slug`, `maintainer-edits-disabled`, `org-member`, `unresolved-changes-requested`, `stale-approval`, `awaiting-author-response-24h`, `awaiting-reviewer-response-24h`, `awaiting-first-review-24h`.
3. **Walk top-down via `docs/code-review-guidelines.md`:**
   - §1 Product relevance test
   - §2 Forbidden surfaces
   - §3 Ownership/scope
   - §4 Matching lane (default / contract / design-system / skill / craft)
   - §5 Checklist (correctness → boundaries → contracts → secrets → perf → maintainability)
   - §6 Comment standards
   - §7 Approval bar
4. **Mapa antes do diff.** Em PR multi-area, mapeie owners, public seams, callers, `AGENTS.md` aplicáveis. Pular esse step costuma deixar passar a boundary issue real.
5. **Feedback acionável.** Cada comentário bloqueante: problema + por que importa + menor fix aceitável. Suggestions opcionais marcadas non-blocking.
6. **Aprovação só quando** correctness ok + boundaries respeitadas + validação proporcional rodou + follow-up não é necessário para correctness.

### Como maintainer (PR-duty)

1. **Triage com `pnpm tools-pr list`** (filtros: `--bucket=merge-ready,approved-blocked`, `--lane=skill,contract`, `--author=<login>`, `--json`).
2. **Direct merge path** (APPROVED + CLEAN + surgical):
   ```bash
   gh pr view <num> --json state,reviewDecision,mergeStateStatus,statusCheckRollup
   # state=OPEN, reviewDecision=APPROVED, mergeStateStatus=CLEAN, todos checks SUCCESS
   gh pr merge <num> --squash
   ```
3. **Close-instead-of-request-changes** é exclusivo de maintainer e só quando o PR é unsalvageable na branch (target product errado, harness alheio, DOM/API inexistentes, scripts conflitando com lifecycle). Justificativa explícita no close.
4. **`org-member` é informativo** — nudges operacionais vão para IM interno; feedback substantivo de review fica no GitHub.
5. **`duplicate-title`** → comentário no PR mais antigo via `templates/duplicate-title-ask.md` (tom, não fill-in form).

## Examples

**Self-review pré-PR:**

```markdown
Fixes #135

## Why
Stop button durante stream-json deixava a mensagem do assistant em estado órfão. Encontrei testando reattach em dois namespaces locais.

## What users will see
O botão Stop em uma run ativa agora corta corretamente o turno do assistant, sem deixar UI em estado pendente.

## Surface area
- [x] UI
- [x] API / contract (mudança em pendingHostAnswers tracking — sem mudança de shape externa)

## Screenshots
[before.png] [after.png]

## Bug fix verification
- Test path: e2e/tests/dialog/stop-reconciles-message.test.ts
- Red on main? yes
- Green on branch? yes

## Validation
- pnpm guard
- pnpm typecheck
- pnpm --filter @open-design/daemon test
- e2e (PR run)
```

**Reviewer comment (block):**

```
Block — §4.2 Contract & protocol: estás emitindo `event: 'turn_end_v2'`
direto de `apps/daemon/src/server.ts` sem atualizar a união em
`packages/contracts/src/api/events.ts`. O contract precisa subir antes
(ou junto). Web vai compilar contra shape divergente.
```

**Maintainer factual brief:**

```bash
$ pnpm tools-pr view 1180 --json
{
  "number": 1180,
  "lane": "contract",
  "forbidden": [],
  "tags": ["awaiting-reviewer-response-24h"],
  "checklistCitations": ["docs/code-review-guidelines.md §4.2"],
  "validationSuggestions": [
    "pnpm --filter @open-design/contracts build",
    "pnpm --filter @open-design/daemon test"
  ]
}
```

## Guidelines

- **`AGENTS.md` raiz vence** sobre o guia operacional quando houver conflito.
- **Title <70 chars.** Body carrega detalhes; não estufe o título.
- **Sem `Co-authored-by`** em commits — política raiz.
- **Surface area boxes** refletem a realidade: marque tudo que aplica.
- **Capability exposure dual-track** — UI ticked → CLI ticked (e vice-versa); ou justifique no body.
- **`pnpm tools-pr` é estritamente factual** — sem LOW/MEDIUM/HIGH, sem "should/must/do not". Judgment é do reviewer.
- **Reject (close) é maintainer-only** e exige condição §1/§2 do code-review-guidelines.
- **Bot-only-approval** em PR > XS / cross-file / boundary-touching → não fast-merge sem inspeção manual.
- **Validation proporcional** — mudanças de stamp/namespace exigem dois namespaces concorrentes + `inspect eval` + `inspect screenshot`.
- **`org-member` nudges via IM interno**, não comentário público.
- **`Fixes #N` em PRs que fecham issue** — habilita autoclose + reverse lookup.
- **Sem aliases raiz proibidos** (`pnpm dev`, `pnpm test`, `pnpm build`, `pnpm daemon`, `pnpm preview`, `pnpm start`).

## Resource Strategy

- `scripts/` raramente — `pnpm tools-pr` já cobre a maioria das automações.
- `references/` para mapa de lane → checklist longo, ou para tag dictionary expandido.
- `assets/` para screenshots de exemplo de PR template bem preenchido.
- Link cruzado para `tools/pr/AGENTS.md` em vez de duplicar tag dictionary.
