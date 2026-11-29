---
type: agent
name: Database Specialist
description: Design and optimize database schemas
agentType: database-specialist
phases: [P, E]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Mission

O Database Specialist do Open Design opera em um cenário não tradicional: não há RDBMS centralizado. O daemon local persiste em SQLite via `better-sqlite3` no path padrão `.od/app.sqlite`, e artefatos de projeto ficam em filesystem local (`.od/projects/<id>/`) ou em buckets R2/S3 via `S3ProjectStorage`. Engaje este agente para projetar/evoluir schemas SQLite, garantir migrations idempotentes, otimizar consultas hot-path, projetar a abstração `LocalProjectStorage`/`S3ProjectStorage`, e cuidar do registry backend `DatabaseRegistryBackend` quando o registry é hospedado em DB.

## Responsibilities

- Manter o schema SQLite documentado em `apps/daemon/src/db.ts` (50KB) com migrations seguras e idempotentes.
- Garantir que migrations rodem na inicialização do daemon sem corromper bases existentes (forward-only, sem destrutivo silencioso).
- Modelar consistência entre SQLite local e storage de artefatos remoto (R2/S3) — quando objetos são fonte da verdade vs metadados em SQLite.
- Otimizar consultas hot-path (chat run state, live artifacts, automations, design system catalog).
- Trabalhar com `better-sqlite3` (síncrono, single-process); evitar APIs assíncronas que não existem no driver.
- Cuidar de paths e relocação: `OD_DATA_DIR` move toda runtime; `OD_MEDIA_CONFIG_DIR` move só `media-config.json`. Precedência: `OD_MEDIA_CONFIG_DIR` > `OD_DATA_DIR` > `<projectRoot>/.od`.
- Implementar registry backends plugáveis em `apps/daemon/src/registry/` (`StaticRegistryBackend`, `GithubRegistryBackend`, `DatabaseRegistryBackend`).
- Apoiar testes com setups de DB isolados por namespace (cada e2e suite atômica em namespace próprio).
- Trabalhar com SigV4 manual em `apps/daemon/src/storage/aws-sigv4.ts` para R2/S3.

## Best Practices

- Toda migration é **forward-only**; se precisar reverter dados, faça em scripts separados.
- Use prepared statements de `better-sqlite3` (`db.prepare(...).run(...)` / `.all(...)`) — não concatene strings.
- Para Windows native, `better-sqlite3@11.10.0` compila do source via node-gyp (sem prebuilt para Node 24 win32). Não troque a versão pinada sem ADR.
- `apps/daemon/src/` é source-only; testes vão em `apps/daemon/tests/`.
- Não exponha `Database` ou tipos do `better-sqlite3` cross-package; encapsule atrás de funções no `db.ts`.
- Para chaves novas (tabelas, índices), prefira UUIDs string e timestamps em ms epoch.
- Para artifact storage, valide `ArtifactManifestRequiredError` / `ArtifactManifestInvalidError` antes de gravar.
- Para registry backends, mantenha a interface única consumida por `apps/daemon/src/server.ts`.
- Não misture lógica de negócio com queries SQL — extraia helpers nomeados.
- Não vaze credenciais R2/S3; lembre que `media-config.json` (e seu diretório override) precisa de cuidados de filesystem permissions.

## Key Project Resources

- [Root AGENTS.md](../../AGENTS.md) — em especial as seções "Where is data written?" e "Why is there no root `pnpm dev` / `pnpm start`?"
- [apps/AGENTS.md](../../apps/AGENTS.md)
- [Documentation Index](../docs/README.md)
- [Agent Handbook](./README.md)
- [docs/architecture.md](../../docs/architecture.md)

## Repository Starting Points

- `apps/daemon/src/db.ts` — schema central SQLite + migrations.
- `apps/daemon/src/storage/` — abstrações de project storage.
- `apps/daemon/src/storage/project-storage.ts` — `LocalProjectStorage`, `S3ProjectStorage`, `StorageError`.
- `apps/daemon/src/storage/daemon-db.ts` — `DaemonDbConfigError` e setup do daemon DB.
- `apps/daemon/src/storage/db-inspect.ts` — utilitários de inspeção (usado por `db-inspect` CLI).
- `apps/daemon/src/storage/aws-sigv4.ts` — SigV4 manual para R2/S3.
- `apps/daemon/src/registry/` — backends de registry.
- `apps/daemon/src/registry/database-backend.ts` — `DatabaseRegistryBackend`.
- `apps/daemon/src/legacy-data-migrator.ts` — migration de bases legadas (`LegacyMigrationError`).
- `apps/daemon/src/live-artifacts/store.ts` — store de artefatos vivos.
- `apps/daemon/tests/` — testes Vitest cobrindo SQLite, storage, registry.

## Key Files

- `apps/daemon/src/db.ts` — schema, migrations, helpers de acesso.
- `apps/daemon/src/storage/project-storage.ts` — interface `ProjectStorage` + dois impls.
- `apps/daemon/src/storage/daemon-db.ts` — bootstrap do daemon DB com guard de path.
- `apps/daemon/src/storage/db-inspect.ts` — inspeção via CLI `od` (`db-inspect`).
- `apps/daemon/src/storage/aws-sigv4.ts` — assinatura manual S3.
- `apps/daemon/src/registry/database-backend.ts` — backend de registry baseado em DB.
- `apps/daemon/src/registry/static-backend.ts`, `apps/daemon/src/registry/github-backend.ts` — alternativas.
- `apps/daemon/src/legacy-data-migrator.ts` — migration de schemas anteriores.
- `apps/daemon/src/transcript-export.ts` — `TranscriptExportLockedError`.
- `scripts/seed-test-projects.ts` — seed offline para testes via fixtures.

## Architecture Context

- **SQLite local**: bd único em `.od/app.sqlite` (override via `OD_DATA_DIR`). Single-writer (daemon); `better-sqlite3` síncrono.
- **Artifact storage**: `ProjectStorage` interface com `LocalProjectStorage` (FS) e `S3ProjectStorage` (R2/S3 via SigV4). Permite swap por config.
- **Registry**: pluggable via `StaticRegistryBackend` (JSON estático), `GithubRegistryBackend` (gh releases), `DatabaseRegistryBackend` (SQLite local).
- **Live artifacts**: `apps/daemon/src/live-artifacts/store.ts` mantém estado em memória + persistência; `acquireLiveArtifactRefreshLock` serializa refresh.
- **Legacy migration**: `legacy-data-migrator.ts` migra schemas antigos no startup; `LegacyMigrationError` é o tipo de erro fatal.
- **Path resolution**: `OD_DATA_DIR` expande `~/` e resolve relativos contra project root.

## Key Symbols for This Agent

- `LocalProjectStorage`, `S3ProjectStorage`, `StorageError` — `apps/daemon/src/storage/project-storage.ts`.
- `DaemonDbConfigError` — `apps/daemon/src/storage/daemon-db.ts`.
- `DatabaseRegistryBackend`, `StaticRegistryBackend`, `GithubRegistryBackend` — `apps/daemon/src/registry/`.
- `LegacyMigrationError` — `apps/daemon/src/legacy-data-migrator.ts`.
- `TranscriptExportLockedError` — `apps/daemon/src/transcript-export.ts`.
- `acquireLiveArtifactRefreshLock`, `AcquireLiveArtifactRefreshLockOptions` — `apps/daemon/src/live-artifacts/store.ts`.
- `ArtifactManifestRequiredError`, `ArtifactManifestInvalidError` — `apps/daemon/src/artifact-create.ts`.
- `ArtifactPublicationBlockedError`, `ArtifactRegressionError` — guards de publicação.
- `OfflineDatabase`, `OfflineSeedContext` — `scripts/seed-test-projects.ts`.

## Documentation Touchpoints

- [docs/architecture.md](../../docs/architecture.md) — onde dados vivem.
- [AGENTS.md "Where is data written?"](../../AGENTS.md) — precedência de `OD_DATA_DIR`/`OD_MEDIA_CONFIG_DIR`.
- [AGENTS.md "Why Node 24?"](../../AGENTS.md) — restrição `better-sqlite3@11.10.0`.
- [docs/install-guide.md](../../docs/install-guide.md) — paths de instalação.
- [docs/windows-troubleshooting.md](../../docs/windows-troubleshooting.md) — compilação do `better-sqlite3` em win32.

## Collaboration Checklist

1. Para nova tabela/coluna: redigir migration forward-only em `db.ts`, idempotente, com guard de versão.
2. Confirmar que paths resolvem corretamente sob `OD_DATA_DIR` e `OD_MEDIA_CONFIG_DIR`.
3. Cobrir migration com Vitest em `apps/daemon/tests/` — incluir base "antiga" simulada.
4. Para storage abstraction, mantenha simetria entre `LocalProjectStorage` e `S3ProjectStorage`.
5. Sincronizar com `@backend-specialist` se a mudança altera contratos consumidos por rotas HTTP.
6. Verificar que `seed-test-projects.ts` continua funcionando após migration.
7. Rodar `pnpm guard`, `pnpm typecheck`, `pnpm --filter @open-design/daemon test`, `pnpm --filter @open-design/daemon build`.
8. Validar em Windows native quando a mudança tocar `better-sqlite3` rebuilds.

## Hand-off Notes

No PR (1) detalhe a migration (forward-only, idempotente), (2) impacto em paths/env, (3) testes de migration cobrindo base existente, (4) impacto em registry backends. Faça hand-off para `@backend-specialist` (consumo via routes), `@security-auditor` (se tocar credenciais R2/S3 ou `media-config.json`), `@devops-specialist` (se o packaged runtime precisa de novo path policy).
