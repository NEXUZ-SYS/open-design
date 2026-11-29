---
type: skill
name: Commit Message
description: Generate commit messages that follow conventional commits and repository scope conventions. Use when Creating git commits after code changes, Writing commit messages for staged changes, or Following conventional commit format for the project
skillSlug: commit-message
phases: [E, C]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill antes de criar qualquer commit no repo Open Design. Casos típicos:

- Commit pós-implementação em qualquer app/package/tool (`apps/web`, `apps/daemon`, `apps/desktop`, `apps/packaged`, `apps/landing-page`, `packages/*`, `tools/*`, `e2e`).
- Fixes ligados a issues (`Fixes #N` no corpo).
- Mudanças em `skills/`, `design-systems/`, `design-templates/`, `craft/`.
- Atualização de governança (`AGENTS.md`, `docs/`, `CONTRIBUTING.md`).

Não use para amend de commit já mergeado (não fazemos amend em main).

## Instructions

1. **Inspecione o staged.** `git status` e `git diff --staged` antes de escrever a mensagem.
2. **Escolha o tipo conventional commit** observando a história recente do repo:
   - `feat(<scope>):` — capacidade nova visível ao usuário.
   - `fix(<scope>):` — correção de bug.
   - `test(<scope>):` — adicionar/ajustar testes sem mudar runtime.
   - `docs(<scope>):` — documentação.
   - `refactor(<scope>):` — reestruturação sem mudança comportamental.
   - `chore(<scope>):` — manutenção, deps, build.
   - `perf(<scope>):` — performance.
3. **Escolha o scope refletindo a área owned.** Histórico recente do repo mostra padrão: `web`, `daemon`, `desktop`, `packaged`, `mcp`, `landing-page`, `contracts`, `sidecar`, `tools-dev`, `tools-pack`, `tools-pr`, `e2e`, nomes de skill/design-system. Exemplos reais recentes:
   - `fix(web): remove duplicate useI18n in ProjectView reattach-restore mock (#2743)`
   - `fix(web): retry failed chat runs without duplicating user message (#2491)`
   - `test(web): mock useI18n in ProjectView reattach-restore suite (#2724)`
   - `feat(mcp): add write_file, delete_file, delete_project tools (#2416)`
   - `fix(landing-page): speed up landing-page CI builds (#2734)`
4. **Subject line.** Modo imperativo, minúsculas, sem ponto final, ≤72 chars idealmente (≤50 quando viável). O número do PR (`(#NNNN)`) é adicionado automaticamente pelo squash-merge.
5. **Corpo opcional.** Explique o **porquê**, não o **o quê** (o diff mostra o quê). Cite issue, PR antecessor, decisão arquitetural.
6. **Trailers.** Use `Fixes #N` / `Closes #N` / `Resolves #N` quando a mudança fecha issue.
7. **Uma preocupação por commit.** "Adicionar skill + refatorar parser + bump de dep" são três commits (idealmente três PRs).
8. **NUNCA adicione `Co-authored-by`** ou qualquer metadado de co-autoria — política explícita em `AGENTS.md` → "Git commit policy".
9. **Comentários em código stay in English** (regra do `CONTRIBUTING.md`), mas mensagem de commit pode usar inglês ou o idioma do contributor — o repo histórico é majoritariamente inglês; mantenha inglês quando o PR for público para todos os reviewers.

## Examples

**Fix scoped — replicando padrão real:**
```
fix(daemon): close stdin only when pendingHostAnswers is empty

Stream-json runs were closing stdin while the host still had
AskUserQuestion answers pending, truncating the follow-up turn.
Track pending answers and gate the close on a non tool_use stop_reason.

Fixes #135
```

**Feature scoped com superfície dupla UI/CLI:**
```
feat(daemon): add od runs:tool-result CLI mirroring /api/runs/:id/tool-result

Closes the dual-track gap so external agents (hermes-agent, openclaw)
can submit tool_result blocks without driving the web UI.
```

**Test-only:**
```
test(e2e): cover stop button reconciling assistant message

Red spec for #135 — fails on main, green on the fix branch.
```

**Docs:**
```
docs(agents): clarify sidecar stamp 5-field invariant

Reviewers were missing the rule when approving PR #1180.
```

**Refactor sem mudança visível:**
```
refactor(contracts): split api/runs.ts by request kind

No runtime change. Improves discoverability for new endpoints.
```

**ANTIPADRÃO — NÃO FAZER:**
```
feat(web): add new feature

Added some changes.

Co-authored-by: Someone <someone@example.com>   <-- PROIBIDO
```

## Guidelines

- **Sem `Co-authored-by` trailers** — vale para humanos e LLMs. Política raiz não-negociável.
- **Imperativo, minúsculas, sem ponto.** "add" e não "added/adds/Added."
- **Scope = área owned**, com nomes curtos e estáveis (`web`, `daemon`, `mcp`, `tools-pr`, `e2e`, `landing-page`).
- **Body explica porquê.** Diff explica o quê.
- **`Fixes #N` no corpo** habilita autoclose no merge e a busca reversa via `gh issue view N --json closedByPullRequestsReferences` → `git tag --contains <sha>`.
- **Uma preocupação por commit**; squash-on-merge cuida do agrupamento por PR.
- **Sem force-push em branch compartilhada** sem pedido explícito do reviewer.
- **Sem skip de hooks** (`--no-verify`, `--no-gpg-sign`) salvo pedido explícito do usuário.
- **PRs não-triviais referenciam issue** existente — se não há, abra discussão/issue primeiro (regra do `CONTRIBUTING.md`).
- **Title format do PR** segue conventional commits também — "imperative + scope" como `add dating-web skill`, `fix daemon SSE backpressure`, `docs: clarify .od layout`.

## Resource Strategy

- `scripts/` raramente — quando muito, um helper local que valida ausência de `Co-authored-by` antes de empurrar.
- `references/` para tabela longa de scopes ativos do repo (se a lista crescer muito).
- `assets/` nunca.
- Link cruzado para `CONTRIBUTING.md` em vez de duplicar política de commit.
