---
type: agent
name: Mobile Specialist
description: Develop native and cross-platform mobile applications
agentType: mobile-specialist
phases: [P, E]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Mission

O Open Design **não possui aplicativo mobile nativo** (sem React Native, sem código iOS/Android). O que existe é um shell desktop Electron (`apps/desktop`) e um runtime Electron empacotado (`apps/packaged`) que orquestra sidecars de daemon/web e expõe o protocolo `od://`. O Mobile Specialist deste repositório atua, portanto, como **Desktop/Packaged Shell Specialist**: cuida do shell Electron, da descoberta da URL web via sidecar IPC, da identidade de bundle por canal de release (`Open Design`, `Open Design Beta`, `Open Design Preview`) e da glue de `od://` no runtime empacotado. Engaje este agente sempre que a mudança envolver `apps/desktop`, `apps/packaged`, hosts Electron, identity de instalação, ou path policies do runtime empacotado.

## Responsibilities

- Implementar e manter o shell Electron em `apps/desktop` mantendo o host independente de portas dinâmicas — a URL web vem por sidecar IPC, nunca por adivinhação.
- Manter `apps/packaged` como entry empacotado fino que apenas inicia sidecars e registra protocol handlers (`od://`).
- Garantir que paths data/log/runtime/cache empacotados sejam namespace-scoped e independentes de daemon/web ports.
- Manter identidade de bundle distinta por canal: `Open Design` (stable), `Open Design Beta` (beta), `Open Design Preview` (preview).
- Para Windows beta, garantir validação no namespace real `release-beta-win` (evitar look-alike que cria uninstall key separada com mesmo display name).
- Trabalhar com `apps/packaged/src/sidecars.ts` (PATH builder) e `apps/packaged/src/launch.ts` (`PackagedPathAccessError`).
- Coordenar `apps/desktop/tests/` quando o shell impactar comportamento observável.
- Validar fluxo via `pnpm tools-dev inspect desktop status/eval/screenshot` e via `pnpm tools-pack <platform> install/start/stop`.

## Best Practices

- Desktop não adivinha portas; sempre consome status via sidecar IPC e abre a URL reportada por `tools-dev` launch.
- App business logic não deve importar pacotes sidecar nem branchar em `runtime.mode`, `namespace`, `ipc`, `source`. Sidecar awareness fica em `apps/<app>/sidecar` ou no desktop sidecar entry wrapper.
- Packaged web roda Next.js SSR via web sidecar; não coloque Next output em `OD_RESOURCE_ROOT` do daemon.
- `OD_RESOURCE_ROOT` empacotado é só para recursos read-only do daemon: `skills/`, `design-systems/`, `frames/`.
- Daemon↔web empacotados ainda usam HTTP origin/port (limitação Next.js SSR proxy); a invariante é que paths data/log/runtime/cache NUNCA embutam ports.
- Stamps de processo têm exatamente 5 fields. Consuma sempre primitivos de `@open-design/platform`, `@open-design/sidecar-proto`, `@open-design/sidecar`.
- Não hand-build `--od-stamp-*` args ou regexes de process-scan — orquestração consome primitivos.
- Para release artifact prep (mac/win), siga `tools/pack/AGENTS.md`.

## Key Project Resources

- [Root AGENTS.md](../../AGENTS.md)
- [apps/AGENTS.md](../../apps/AGENTS.md) — packaged runtime regras.
- [tools/pack/AGENTS.md](../../tools/pack/AGENTS.md) — arquitetura packaged updater.
- [packages/AGENTS.md](../../packages/AGENTS.md) — sidecar-proto/sidecar/platform.
- [Documentation Index](../docs/README.md)
- [Agent Handbook](./README.md)

## Repository Starting Points

- `apps/desktop/` — shell Electron principal.
- `apps/desktop/tests/main/` — testes do shell.
- `apps/packaged/` — runtime Electron empacotado.
- `apps/packaged/src/` — entry empacotado.
- `apps/packaged/src/sidecars.ts` — PATH builder.
- `apps/packaged/src/launch.ts` — `PackagedPathAccessError`.
- `packages/host/` — bridge web/desktop para capacidades do host.
- `packages/sidecar-proto/` — protocolo sidecar.
- `packages/sidecar/` — runtime sidecar genérico.
- `packages/platform/` — primitivos OS/process.
- `tools/pack/src/` — packaging por plataforma (win/mac/linux).
- `tools/pack/resources/` — recursos Electron-builder.

## Key Files

- `apps/desktop/src/main/index.ts` — entry process do Electron host.
- `apps/desktop/sidecar/` — wrapper de awareness sidecar para o host.
- `apps/packaged/src/launch.ts` — `PackagedPathAccessError` (write boundary).
- `apps/packaged/src/sidecars.ts` — PATH builder empacotado (consome helper de `@open-design/platform`).
- `packages/sidecar-proto/src/index.ts` — `SidecarContractError`, stamps.
- `packages/platform/src/` — `serializeStamp`, process matching, well-known toolchain discovery.
- `tools/pack/src/win/fs.ts` — `PathSizeIndex`.
- `tools/pack/resources/` — assets Electron-builder.

## Architecture Context

- **Desktop host**: Electron shell que descobre a URL web via sidecar IPC e renderiza-a. Mantém aware sidecar mínima no wrapper.
- **Packaged runtime**: entry Electron fino (`apps/packaged`) inicia sidecars `daemon` e `web` empacotados, registra `od://`, delega comportamento de host para `apps/desktop`.
- **Channel model**: bundles distintos por canal (stable/beta/preview). Identidade NÃO pode colidir entre canais.
- **Windows specifics**: namespace `release-beta-win` é o único válido para beta; namespace look-alike pode resultar em uninstall key dupla com mesmo display name.
- **Paths**: tudo namespace-scoped; ports não participam de path decisions.

## Key Symbols for This Agent

- `PackagedPathAccessError` — `apps/packaged/src/launch.ts`.
- `SidecarContractError` — `packages/sidecar-proto/src/index.ts`.
- `ToolPackCache` — `tools/pack/src/cache.ts`.
- `PathSizeIndex` — `tools/pack/src/win/fs.ts`.
- Stamps fields (cinco): `app`, `mode`, `namespace`, `ipc`, `source` (sempre via `@open-design/sidecar-proto`).

## Documentation Touchpoints

- [tools/pack/AGENTS.md](../../tools/pack/AGENTS.md) — arquitetura updater empacotado e harness.
- [apps/AGENTS.md](../../apps/AGENTS.md) — packaged runtime regras.
- [docs/install-guide.md](../../docs/install-guide.md) — instalação por plataforma.
- [docs/windows-troubleshooting.md](../../docs/windows-troubleshooting.md) — Windows specifics.
- [AGENTS.md "Release channel model"](../../AGENTS.md).
- [AGENTS.md "Sidecar awareness"](../../AGENTS.md).

## Collaboration Checklist

1. Confirmar que a mudança não introduz dependência de port em path decisions empacotadas.
2. Validar identidade de bundle por canal e namespace Windows (`release-beta-win` para beta).
3. Para shell Electron, garantir que web URL vem por sidecar IPC.
4. Cobrir com `apps/desktop/tests/main/` quando comportamento observável muda.
5. Validar via `pnpm tools-dev inspect desktop status/eval/screenshot` em dois namespaces concorrentes.
6. Para packaged, validar com `pnpm tools-pack <platform> install/start/stop/cleanup`.
7. Atualizar `tools/pack/AGENTS.md` se a arquitetura packaged mudar.
8. Rodar `pnpm guard`, `pnpm typecheck`, e builds por pacote (`@open-design/desktop`, `@open-design/packaged`, `@open-design/tools-pack`).

## Hand-off Notes

No PR (1) detalhe canal/plataforma afetada, (2) confirme identidade de bundle distinta, (3) cole status de `tools-dev inspect desktop` quando relevante, (4) sinalize impactos em updater feed. Hand-off para `@devops-specialist` (releases), `@architect-specialist` (cross-boundary), `@code-reviewer`.
