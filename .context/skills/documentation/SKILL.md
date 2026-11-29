---
type: skill
name: Documentation
description: Generate and update technical documentation. Use when Documenting new features or APIs, Updating docs for code changes, or Creating README or getting started guides
skillSlug: documentation
phases: [P, C]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill quando precisar escrever ou atualizar documentação no Open Design. Casos típicos:

- Nova capacidade que afeta `README.md` e `README.zh-CN.md` (paralelos).
- Mudança em arquitetura/spec/protocolo que afeta `docs/spec.md`, `docs/architecture.md`, `docs/skills-protocol.md`, `docs/agent-adapters.md`, `docs/modes.md`.
- Nova regra de boundary, lifecycle, ou validação — atualizar `AGENTS.md` raiz e/ou `AGENTS.md` por diretório (`apps/AGENTS.md`, `packages/AGENTS.md`, `tools/AGENTS.md`, `e2e/AGENTS.md`).
- Nova chave i18n nas 18 locales sob `apps/web/src/i18n/locales/*.ts` (`ar`, `de`, `en`, `es-ES`, `fa`, `fr`, `hu`, `id`, `ja`, `ko`, `pl`, `pt-BR`, `ru`, `th`, `tr`, `uk`, `zh-CN`, `zh-TW`).
- Nova skill em `skills/<slug>/SKILL.md` ou novo design system em `design-systems/<slug>/DESIGN.md`.
- Nova entrada em `docs/roadmap.md`, `docs/references.md`, `docs/code-review-guidelines.md`, `specs/current/...`.

Não use para comentários inline de código triviais — `CONTRIBUTING.md` veda narração ("loop through items").

## Instructions

1. **Identifique onde a doc vive.** Mapa do repo:
   - **Root `AGENTS.md`** — única fonte de verdade para boundaries inter-repo, workflow, comandos. Não duplicar detalhes de módulo aqui.
   - **`<dir>/AGENTS.md`** — detalhes específicos do módulo (`apps/`, `packages/`, `tools/`, `e2e/`, `skills/`, `design-templates/`, `design-systems/`, `craft/`).
   - **`docs/`** — spec, arquitetura, protocolos, guidelines de review, roadmap.
   - **`README.md` + `README.zh-CN.md`** — onboarding paralelo.
   - **`CONTRIBUTING.md` + `CONTRIBUTING.zh-CN.md`** — fluxo de contribuição.
   - **`QUICKSTART.md`** — TL;DR de setup.
   - **`apps/web/src/i18n/locales/*.ts`** — UI translations das 18 locales.
   - **`apps/web/src/i18n/types.ts`** — typed `Dict` (toda chave precisa estar em todas as 18 locales — `typecheck` quebra se faltar).
2. **Audiência primeiro.** Maintainer leitor de `AGENTS.md` ≠ contributor lendo `CONTRIBUTING.md` ≠ usuário lendo `README.md`. Tom e profundidade diferentes.
3. **Inglês como source language.** Comentários em código sempre em inglês (regra `CONTRIBUTING.md`). `skills/`, `design-systems/`, prompts agenticos ficam em inglês — locales traduzem só UI chrome, core docs e display metadata de gallery.
4. **i18n: sequência obrigatória.** Adicione a chave em `types.ts` primeiro; ela passa a ser **typed**. Cobertura faltando em qualquer locale = erro de typecheck. Use `pnpm --filter @open-design/web test` para validar; `content.test.ts` falha quando German display coverage drifta.
5. **READMEs paralelos.** Se editar `README.md` mudando estrutura de seção, atualize `README.zh-CN.md` (e demais locales presentes: `README.de.md`, `README.fr.md`, `README.ja-JP.md`). Edits puramente de typo podem ficar restritos ao source.
6. **Não invente regra nova em doc operacional** sem refletir em `AGENTS.md`. `docs/code-review-guidelines.md` é guia operacional — quando regra muda, `AGENTS.md` ganha; atualize o guia na mesma PR.
7. **AGENTS.md por diretório é leitura obrigatória do agente** entrando no módulo. Mantenha-o focado em invariantes locais, não duplique conteúdo do root.
8. **Skills usam `SKILL.md`** seguindo a convenção Claude Code + extensão `od:` opcional. Sem registration step — drop in + restart do daemon.
9. **Design systems usam `DESIGN.md`** com 9 seções fixas (1. Visual Theme, 2. Color, 3. Typography, 4. Spacing & Grid, 5. Layout & Composition, 6. Components, 7. Motion & Interaction, 8. Voice & Brand, 9. Anti-patterns). Slug ASCII normalizado (`linear.app` → `linear-app`).
10. **Valide.** `pnpm guard` + `pnpm typecheck` rodam mesmo em PR docs-only. Para mudanças i18n, `pnpm --filter @open-design/web test`.

## Examples

**Adicionando chave i18n (sequência completa):**

```ts
// 1. apps/web/src/i18n/types.ts
export interface Dict {
  // ...
  projectView: {
    reattachRestore: {
      title: string;
      retryButton: string;   // chave nova
    };
  };
}
```

```ts
// 2. apps/web/src/i18n/locales/en.ts (e mais 17 locales)
projectView: {
  reattachRestore: {
    title: 'Restore session',
    retryButton: 'Retry',
  },
},
```

```ts
// 2b. apps/web/src/i18n/locales/pt-BR.ts
projectView: {
  reattachRestore: {
    title: 'Restaurar sessão',
    retryButton: 'Tentar de novo',
  },
},
```

```bash
# 3. Validar
pnpm typecheck
pnpm --filter @open-design/web test
```

**Atualizando AGENTS.md por diretório:**

```markdown
<!-- apps/daemon/AGENTS.md -->
## Agent runtime conventions

`RuntimeAgentDef.promptInputFormat` selects how the daemon writes the prompt to a child's stdin.
The default `'text'` writes the composed prompt and ends stdin immediately. `'stream-json'`
wraps the prompt as one JSONL `user` message and KEEPS stdin open ...
```

Note: detalhe específico do módulo daemon — não duplicar no root `AGENTS.md`.

**Skill nova:**

```markdown
<!-- skills/my-skill/SKILL.md -->
---
name: My Skill
description: Renders an X artifact for use case Y.
od:
  craft:
    requires: [typography, color]
---

## Overview
...
```

## Guidelines

- **Root `AGENTS.md` é fonte de verdade.** Quando guidelines/spec divergirem, root ganha — atualize o guia operacional na mesma PR.
- **AGENTS.md por diretório** stays focused em invariantes locais; sem duplicação.
- **18 locales sincronizados.** Sem missing key — `typecheck` falha.
- **Comentários em código em inglês.** Mesmo em PR de tradução.
- **Sem narração** (`// loop through items`). Comentários para intenção/constraint não-óbvia.
- **READMEs paralelos** mantidos em sincronia estrutural.
- **Skills/design-systems source stays English** — só UI chrome e metadata vão para locales.
- **Sem novas regras em `docs/code-review-guidelines.md`** sem refletir em `AGENTS.md` autoritativo.
- **Doc-only PRs ainda rodam `pnpm guard` + `pnpm typecheck`** (regra do §7 do code-review-guidelines).
- **9 seções fixas no `DESIGN.md`.** Headings precisam estar lá — bodies vazios são tolerados quando dado é difícil de extrair.

## Resource Strategy

- `scripts/` para gerador de tabela (ex.: lista de locales que falta uma chave específica).
- `references/` para checklist longo (ex.: paridade entre `README.md` e `README.zh-CN.md`).
- `assets/` para imagens incorporadas em doc apenas se estritamente necessário.
- Link cruzado para `TRANSLATIONS.md` em vez de duplicar workflow de locale.
