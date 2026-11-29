---
type: doc
name: tooling
description: Scripts, IDE settings, automation, and developer productivity tips
category: tooling
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Tooling & Productivity Guide

O Open Design tem **quatro control-planes oficiais** (`tools-dev`, `tools-pack`, `tools-pr`, `tools-serve`) e **dois gates de raiz** (`pnpm guard`, `pnpm typecheck`). Esses são os únicos comandos no root scripts, por design (`AGENTS.md` § Root command boundary). Qualquer outra automação importante (i18n, sync, seed, release, guard) vive em `scripts/` em TypeScript executado via `tsx`.

A regra é: **não criar aliases de lifecycle no root** (`pnpm dev`/`start`/`daemon`/`build`/`test` são todos reservados / proibidos). Cada superfície tem um control-plane dedicado, com flags consistentes (`--daemon-port`, `--web-port`, `--namespace`, `--json`).

## Required Tooling

- **Node `~24`** (`package.json#engines.node`). macOS/Linux/WSL2 são primários; Windows native é best-effort.
  - macOS/Linux: pinning via `.node-version` + (opcional) Nix flake.
  - Windows: `winget install OpenJS.NodeJS.LTS` ou download direto de [nodejs.org](https://nodejs.org). Não use Node 22 — lockfile pinou `better-sqlite3@11.10.0`, que sem prebuilt no Windows compila do source via node-gyp.
- **pnpm 10.33.2** (`package.json#packageManager`).
  - macOS/Linux: `corepack enable`.
  - Windows: `corepack enable` falha (EPERM em `Program Files`); use `npm install -g pnpm@10.33.2`.
- **TypeScript 5.9.3** + **tsx 4.22.3** — instalados como devDependencies do workspace.
- **Visual Studio Build Tools 2022+** (apenas Windows) — necessário para compilar `better-sqlite3` do source.
- **Electron 38.x** (pinado pelo workspace) — instalado automaticamente pelo `pnpm install` via `onlyBuiltDependencies`.
- **Native build deps**: `better-sqlite3`, `electron`, `electron-winstaller`, `sharp`, `esbuild`, `protobufjs`, `core-js` — todas na allowlist `onlyBuiltDependencies` em `package.json`.
- **`gh` CLI** — para abrir PRs (`gh pr create ...`) e operações de PR (`pnpm tools-pr` é wrapper read-only sobre `gh`).
- **Git** — `Co-authored-by` trailer é proibido por política (`AGENTS.md` § Git commit policy).
- **Opcional: Nix flake** — `flake.nix` + `flake.lock`; mudanças em `pnpm-lock.yaml` exigem `pnpm nix:update-hash`. Pode ser ignorado se você não usa Nix; nesse caso, confie no PR `Validate workspace` gate.

## Recommended Automation

Comandos canônicos (a maioria documentada em `AGENTS.md` § Common commands):

**Lifecycle local — `pnpm tools-dev`:**

```bash
pnpm install
pnpm tools-dev                           # full stack: daemon -> web -> desktop
pnpm tools-dev start web                 # apenas web em background
pnpm tools-dev run web --daemon-port 17456 --web-port 17573  # foreground web (Playwright webServer)
pnpm tools-dev status --json
pnpm tools-dev logs --json
pnpm tools-dev logs --namespace <name> --json
pnpm tools-dev inspect desktop status --json
pnpm tools-dev inspect desktop screenshot --path /tmp/open-design.png
pnpm tools-dev stop
pnpm tools-dev check                     # pré-requisitos locais
```

**Gates de validação (root):**

```bash
pnpm guard          # style policy + dependency spec + JS allowlist + style-policy.test.ts
pnpm typecheck      # workspace-wide via pnpm -r --workspace-concurrency=4
```

**Fixture services — `pnpm tools-serve`:**

```bash
pnpm tools-serve start updater           # metadata e artifacts determinísticas
```

**Build/install/release packaged — `pnpm tools-pack`:**

```bash
pnpm tools-pack mac build --to all
pnpm tools-pack mac install
pnpm tools-pack mac cleanup

pnpm tools-pack win build --to nsis
pnpm tools-pack win install
pnpm tools-pack win inspect --expr "document.title"
pnpm tools-pack win cleanup

pnpm tools-pack linux build --to appimage
pnpm tools-pack linux install
pnpm tools-pack linux install --headless
pnpm tools-pack linux start --headless
pnpm tools-pack linux stop --headless
pnpm tools-pack linux build --containerized
```

**PR duty (maintainer) — `pnpm tools-pr`:**

```bash
pnpm tools-pr list
pnpm tools-pr list --bucket=merge-ready,approved-blocked
pnpm tools-pr list --lane=skill,contract --json
pnpm tools-pr view 1180
pnpm tools-pr view 1180 --json
pnpm tools-pr classify --all
pnpm tools-pr classify 1180
pnpm tools-pr assignment
```

`tools-pr` é **somente leitura** sobre a superfície do PR (nunca aprova/mergeia/comenta/fecha). Side effects continuam sendo `gh` explícitos.

**Builds por package:**

```bash
pnpm --filter @open-design/web typecheck
pnpm --filter @open-design/web test
pnpm --filter @open-design/web build
pnpm --filter @open-design/daemon test
pnpm --filter @open-design/daemon build
pnpm --filter @open-design/desktop build
pnpm --filter @open-design/tools-dev build
pnpm --filter @open-design/tools-pack build
pnpm --filter @open-design/tools-pr build
pnpm --filter @open-design/tools-serve build
```

**Scripts de manutenção (root `scripts/` via root scripts em `package.json`):**

```bash
pnpm nix:update-hash                     # regenerate nix/pnpm-deps.nix
pnpm i18n:check                          # valida chaves em todas as locales
pnpm i18n:coverage                       # relatório de coverage de i18n
pnpm sync:community-pets                 # sync de pet-share / hatchery
pnpm bake:community-pets                 # materializa community pets
pnpm seed:test-projects                  # seeds para test
pnpm seed:curated-design-skills          # seeds curated skills
```

Outros scripts em `scripts/` (não expostos como root scripts mas rodáveis via `tsx`/`node`):

- `scripts/style-policy.ts` + `scripts/style-policy.test.ts` — verifica cores hardcoded.
- `scripts/guard.ts` — entrypoint do `pnpm guard`.
- `scripts/check-tokens-fixture-sync.ts`, `scripts/check-design-system-package-quality.ts`, `scripts/check-design-system-manifests.test.ts`, `scripts/check-design-system-flag-parity.ts`, `scripts/check-components-manifest-extraction.ts`, `scripts/check-components-fixtures.ts` — verifications de design system e components.
- `scripts/release-stable.ts`, `scripts/release-nightly.ts`, `scripts/release-preview.ts`, `scripts/release-beta.ts` — drivers de release por canal.
- `scripts/notebooklm-export-github.ts` — export para NotebookLM.
- `scripts/sync-litellm-models.ts`, `scripts/sync-design-systems.ts` — sync de catálogos.
- `scripts/normalize-plugin-scenarios.ts`, `scripts/extract-components-manifest.ts`, `scripts/batch-design-system-test.ts` — automações dirigidas.
- `scripts/migrate-to-plugins/` — migração de skills para plugin runtime.

**Workflows pós-mudança importantes:**

- Mudou `pnpm-lock.yaml` → `pnpm nix:update-hash` + `nix flake check --print-build-logs --keep-going` (ou deixe o gate `Validate workspace` rodar no PR).
- Mudou manifest / workspace layout / bin entries → `pnpm install`.
- Mudou stamp/namespace de sidecar → rode duas namespaces concorrentes + `pnpm tools-dev inspect desktop eval` + `inspect screenshot` para cada.
- Mudou paths/logs → `pnpm tools-dev logs --namespace <name> --json` e confirme paths sob `.tmp/tools-dev/<namespace>/...`.

## IDE / Editor Setup

- **VS Code recommended extensions** (ad-hoc — `.vscode/` não é parcial committado):
  - **ESLint** + **Prettier** (a config oficial é dirigida por `pnpm guard`; o `style-policy.test.ts` cobre regras de CSS).
  - **Tailwind CSS IntelliSense** se você tocar a Web (a Web não usa Tailwind no momento, mas templates podem).
  - **Playwright Test for VS Code** para debug em `e2e/ui/`.
  - **Vitest Runner** para `apps/web/tests/`, `apps/daemon/tests/`, etc.
  - **Mermaid Markdown Syntax Highlighting** para diagramas em `.context/docs/`.
- **Workspace TS**: garanta que VS Code use a versão `5.9.3` do workspace (comando "TypeScript: Select TypeScript Version" → "Use Workspace Version"). Sem isso, edits em arquivos cross-pacote podem mostrar erros falsos.
- **Path patterns**:
  - `apps/web/` usa imports relativos + alias `@/` para `apps/web/src/`.
  - `e2e/` usa alias `@/*` para `e2e/lib/*` (local ao package).
  - `packages/contracts/` é importado como `@open-design/contracts`.
- **Editor format-on-save** — recomendado para evitar diffs ruidosos. Não há hook automático global; cada autor garante.
- **`.gitignore` essentials** — `.od/`, `.tmp/`, Playwright reports, agent scratch dirs já estão excluídos; nunca force-add.

## Productivity Tips

- **Namespaces concorrentes**: quando precisar comparar comportamento entre `main` e seu branch, rode dois `pnpm tools-dev` em namespaces distintos. Paths e sockets ficam segregados por `/tmp/open-design/ipc/<namespace>/` e `.tmp/tools-dev/<namespace>/`.
- **JSON output para tudo**: a maioria dos subcomandos aceita `--json` (`tools-dev status --json`, `tools-dev logs --json`, `tools-pr classify --all`). Combine com `jq` para automação.
- **`od --prompt-file -`**: o CLI aceita prompt longo via `--prompt-file <path|->`, ideal para heredocs e composição com `xargs`/`jq`/external agents.
- **Workspace-concurrency**: `pnpm -r --workspace-concurrency=4` em `pnpm typecheck` torna validação rápida; combine com `--filter` quando estiver mexendo em sub-grafo.
- **`pnpm guard` antes de commit**: pega style-policy violations cedo (CSS hardcoded color → `CssNamedColorMatch`/`StylePolicyViolation`).
- **DevFlow integrado**: este repo expõe skills DevFlow (`devflow:devflow-status`, `devflow:devflow-sync`, `devflow:devflow-adr`, `/security-review`, `/code-review`, `/run`, `/verify`). Use-as antes de PR para reduzir surface de blocking feedback.
- **`pnpm tools-pr` para autodiagnóstico de PR**: rode `pnpm tools-pr view <num> --json` no seu próprio PR para ver as tags que um maintainer enxerga.
- **Aprenda o "trio" UI/HTTP/CLI**: ao adicionar capability, abra simultaneamente o route handler (`apps/daemon/src/*-routes.ts`), o tipo (`packages/contracts/src/api/`) e o subcomando (`apps/daemon/src/cli.ts`). Manter os três side-by-side reduz drift.
- **Aliases úteis de shell** (opcional, em `.zshrc`/`.bashrc`):
  - `alias odd='pnpm tools-dev'` — lifecycle local.
  - `alias odp='pnpm tools-pr'` — PR-duty.
  - `alias odpk='pnpm tools-pack'` — packaging.

Relacionados: [Development Workflow](./development-workflow.md), [Testing Strategy](./testing-strategy.md), [Arquitetura](./architecture.md).
