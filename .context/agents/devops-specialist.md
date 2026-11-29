---
type: agent
name: Devops Specialist
description: Design and maintain CI/CD pipelines
agentType: devops-specialist
phases: [E, C]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Mission

O DevOps Specialist orquestra o ciclo de vida local (dev), o pipeline de packaging (`tools-pack`), as fixture services (`tools-serve`), o release-channel model (beta, nightly, preview, stable) e a integração Nix do repositório. Engaje este agente para mudanças em `tools/dev`, `tools/pack`, `tools/serve`, scripts de release (`scripts/release-*.ts`), pipelines GitHub Actions, flake.nix, instalação Linux/macOS/Windows e packaged updater.

## Responsibilities

- Manter `pnpm tools-dev` como única entrada de lifecycle local (proibido criar `pnpm dev`, `pnpm start`, `pnpm dev:all`).
- Manter `pnpm tools-pack` como única superfície de packaging/release artifact preparation.
- Manter `pnpm tools-serve` como única superfície de fixture services (a primeira é `tools-serve start updater`).
- Garantir que paths runtime/data/log empacotados sejam namespace-scoped e independentes de portas.
- Cuidar do release-channel model: `beta` (R&D), `nightly` (gate stable), `preview` (stable-rigor), `stable` (delivery). Identidade de bundle: `Open Design`, `Open Design Beta`, `Open Design Preview`.
- Garantir validação Windows beta no namespace real `release-beta-win` (evita namespace look-alike que produz uninstall key separada).
- Sincronizar `pnpm-lock.yaml` com `nix/pnpm-deps.nix` via `pnpm nix:update-hash` toda vez que o lockfile mudar.
- Manter `scripts/guard.ts` (rodado por `pnpm guard`) atualizado com novas categorias quando necessário.
- Coordenar fluxo de instalação Linux via `tools-pack linux build --to appimage` (e variantes containerized/headless).
- Operar `pnpm tools-pr` como tooling read-only para o PR-duty.

## Best Practices

- Não introduza root aliases (`pnpm build`, `pnpm test`, `pnpm dev`, `pnpm start`, `pnpm daemon`, `pnpm preview`).
- Não introduza `NEXT_PORT`; orquestre via `OD_PORT` (daemon target) e `OD_WEB_PORT` (web listener).
- Não hand-build `--od-stamp-*` ou regexes de process-scan em orquestração — consuma `@open-design/sidecar-proto`, `@open-design/sidecar`, `@open-design/platform`.
- Toda mudança em `pnpm-lock.yaml` requer refresh do hash Nix (`pnpm nix:update-hash`) seguido de `nix flake check --print-build-logs --keep-going`.
- Mantenha pack-specific Electron-builder resources em `tools/pack/resources/`; não referencie app/docs/download assets diretamente da lógica do pack.
- Para beta/preview/stable, verifique identidade de bundle distinta e Windows namespace real antes de tagear.
- Ao alterar paths empacotados, valide com dois namespaces concorrentes (`pnpm tools-dev inspect desktop eval/screenshot`).
- `tools-pr` é read-only: nunca aprove/feche/merge/comente via tool — side effects ficam em `gh` calls explícitas do maintainer.
- Mantenha conventional commits e branch-protect; `Co-authored-by` proibido por policy.

## Key Project Resources

- [Root AGENTS.md](../../AGENTS.md)
- [tools/AGENTS.md](../../tools/AGENTS.md)
- [tools/pack/AGENTS.md](../../tools/pack/AGENTS.md) — packaged updater architecture.
- [tools/pr/AGENTS.md](../../tools/pr/AGENTS.md)
- [Documentation Index](../docs/README.md)
- [Agent Handbook](./README.md)

## Repository Starting Points

- `tools/dev/` — `@open-design/tools-dev`, bin `tools-dev`.
- `tools/pack/` — `@open-design/tools-pack`, bin `tools-pack`, win/mac/linux subpastas.
- `tools/pack/src/win/`, `tools/pack/src/mac/` — lanes plataforma-específicas.
- `tools/pack/resources/` — recursos Electron-builder do pack.
- `tools/pr/` — `@open-design/tools-pr`, bin `tools-pr`.
- `tools/serve/` — `@open-design/tools-serve`, bin `tools-serve` (primeiro service: updater).
- `scripts/release-beta.ts`, `scripts/release-nightly.ts`, `scripts/release-preview.ts`, `scripts/release-stable.ts` — scripts de release por canal.
- `scripts/guard.ts` — guard root.
- `scripts/update-nix-pnpm-deps-hash.ts` — refresh do hash pnpm-deps Nix.
- `scripts/sync-litellm-models.ts`, `scripts/sync-design-systems.ts`, `scripts/sync-community-pets.ts` — sync de dados de release.
- `flake.nix`, `flake.lock`, `nix/` — integração Nix.
- `.github/workflows/` — pipelines CI.
- `deploy/` — assets de instalação Linux.

## Key Files

- `tools/dev/src/` — implementação do tools-dev (status, logs, inspect, run).
- `tools/pack/src/cache.ts` — `ToolPackCache`.
- `tools/pack/src/win/fs.ts` — `PathSizeIndex`.
- `tools/pack/src/mac/...` — lanes macOS (sign/notarize/dmg).
- `tools/pack/src/linux/...` — AppImage + containerized build.
- `scripts/release-stable.ts` — `ReleaseChannel`, `GitHubRelease`, `ParsedStableVersion`, validações nightly→stable.
- `scripts/release-preview.ts` — versões `X.Y.Z-preview.N`, feeds `preview/latest`.
- `scripts/release-beta.ts` — versões `X.Y.Z-beta.N`.
- `scripts/guard.ts` — `GuardCheck`, `DependencySpecViolation`, allowlist legacy JS.
- `flake.nix` — entry Nix; `nix/pnpm-deps.nix` — hash pnpm-deps.

## Architecture Context

- **Lifecycle local**: `pnpm tools-dev` orquestra daemon → web → desktop com flags `--daemon-port`/`--web-port` e env `OD_PORT`/`OD_WEB_PORT`.
- **Packaged runtime**: `tools-pack <platform> build/install/start/stop/logs/uninstall/cleanup/list/reset` + release artifact prep (mac, win) + Linux AppImage (com optional containerized).
- **Channel model**: beta diário (R&D), nightly (gate stable), preview (early-access stable-rigor), stable (delivery). Stable depende de nightly, não de preview.
- **Bundles**: mac/win/linux com identidade distinta por canal; Windows beta deve usar namespace `release-beta-win`.
- **Updater**: `tools-serve start updater` provê metadados/artifacts determinísticos para teste; feeds reais sob `<channel>/latest` em R2.
- **Nix**: flake.nix + `pnpm-deps.nix` (hash regenerado por `pnpm nix:update-hash`); CI roda `nix flake check`.
- **Guard**: `pnpm guard` valida JS allowlist, dependency-spec, style-policy, design-system manifests, components fixtures.

## Key Symbols for This Agent

- `ToolPackCache` — `tools/pack/src/cache.ts`.
- `PathSizeIndex` — `tools/pack/src/win/fs.ts`.
- `ReleaseChannel`, `GitHubRelease`, `ParsedStableVersion`, `ParsedNightlyVersion`, `StableNightlyValidation` — `scripts/release-stable.ts`.
- `ParsedPreviewVersion`, `ParsedPreviewMetadata` — `scripts/release-preview.ts`.
- `ParsedBetaVersion`, `ParsedBetaMetadata` — `scripts/release-beta.ts`.
- `GuardCheck`, `DependencySpecViolation`, `DependencySpecStats`, `StylePolicyViolation` — `scripts/guard.ts`.
- `extractExpectedHash`, `main` — `scripts/update-nix-pnpm-deps-hash.ts`.

## Documentation Touchpoints

- [tools/pack/AGENTS.md](../../tools/pack/AGENTS.md) — arquitetura do packaged updater e harness.
- [tools/AGENTS.md](../../tools/AGENTS.md) — boundaries de orquestração.
- [tools/pr/AGENTS.md](../../tools/pr/AGENTS.md) — playbook PR-duty.
- [docs/install-guide.md](../../docs/install-guide.md) — instalação local.
- [docs/windows-troubleshooting.md](../../docs/windows-troubleshooting.md) — build do `better-sqlite3` no Windows.
- [docs/self-hosting-a-registry.md](../../docs/self-hosting-a-registry.md) — self-host de registry.
- [docs/publishing-a-plugin.md](../../docs/publishing-a-plugin.md).
- [AGENTS.md "Release channel model"](../../AGENTS.md).

## Collaboration Checklist

1. Toda mudança no `pnpm-lock.yaml` → `pnpm nix:update-hash` + `nix flake check`.
2. Toda alteração em pack/dev/serve roda `pnpm typecheck` + `pnpm --filter @open-design/<tool> build`.
3. Antes de mexer em release scripts, ler `tools/pack/AGENTS.md` e confirmar canal/identidade bundle.
4. Para mudanças de path empacotado, validar dois namespaces concorrentes com `pnpm tools-dev inspect desktop eval/screenshot`.
5. Para mudanças no updater, rodar `pnpm tools-serve start updater` e exercitar fluxo packaged correspondente.
6. Atualizar `docs/install-guide.md` / `docs/windows-troubleshooting.md` se a experiência de instalação mudar.
7. Confirmar que CI workflows refletem novos comandos (não introduzir root aliases novos).
8. Cuidar dos rebuilds Windows `better-sqlite3` (node-gyp + VS Build Tools 2022+) sem mudar a versão pinada.

## Hand-off Notes

No PR (1) detalhe canal impactado e identidade de bundle, (2) updates de hash Nix, (3) novos comandos `tools-*`, (4) updates de updater/feed. Sincronize com `@architect-specialist` para impactos cross-app, `@security-auditor` (se mudou identity/signing/notarization), `@documentation-writer` (atualização de install-guide).
