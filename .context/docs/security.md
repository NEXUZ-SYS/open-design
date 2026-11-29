---
type: doc
name: security
description: Security policies, authentication, secrets management, and compliance requirements
category: security
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## Security & Compliance Notes

Open Design é um produto **local-first**: o daemon roda na máquina do usuário, manipula tokens de CLIs de agente, gerencia child processes privilegiados, persiste artefatos no FS e expõe um servidor HTTP/SSE em loopback. O modelo de ameaça assume três classes principais:

1. **Local privilege**: o daemon spawna binários externos (Claude Code, Cursor, Codex). Comprometer o resolver de `runtimes/launch.ts` ou a search list de `packages/platform` significa execução arbitrária.
2. **Secret leakage**: tokens de agente (`media-config.json`), credenciais de OAuth (MCP), GitHub PATs e quaisquer chaves de provider não podem vazar via commits, logs, artefatos servidos nem evidência de PR.
3. **Supply chain**: o repo é multi-canal (`beta`/`nightly`/`preview`/`stable`). Mascarar uma build beta como stable, ou aceitar um `Co-authored-by` falso, são caminhos de typosquatting/spoofing.

A postura é: **defesa por estrutura** (boundaries de pacote, contracts puros, paths namespace-scoped), **defesa por verificação** (`pnpm guard`, lanes de review, OWASP-style security review via `/security-review`), e **defesa por convenção** (sem `Co-authored-by`, sem committar `.od/`/`.tmp/`/`.env`, sempre namespace real para validar Windows beta).

## Authentication & Authorization

Open Design **não autentica usuários finais** — assume que o usuário local controla a máquina. Autenticação acontece nas integrações externas:

- **Agent CLIs**: cada agent tem seu próprio fluxo de auth. O daemon prova auth-status via `AgentAuthProbeResult` em `apps/daemon/src/runtimes/auth.ts`. Tokens nunca são solicitados via UI/CLI do Open Design — o usuário autentica diretamente no CLI do agente (e.g. `claude login`).
- **MCP servers**: OAuth flow gerenciado por `PendingAuthCache` em `apps/daemon/src/mcp-oauth.ts:456`. Tokens vivem no escopo de cada MCP server config (`AcpMcpServer` em `apps/daemon/src/mcp-config.ts:377`).
- **HTTP local**: daemon escuta em loopback (porta governada por `tools-dev`). Sem auth header — confiança baseada em loopback + tool tokens.
- **Tool tokens**: `ToolTokenRegistry` em `apps/daemon/src/tool-tokens.ts:118` gera/valida tokens scoped para tool invocations dentro de uma run.
- **Sidecar IPC**: socket POSIX em `/tmp/open-design/ipc/<namespace>/<app>.sock`. Permissão do socket é do usuário; namespace separa instâncias concorrentes.
- **Packaged identity**: o app empacotado é channel-distinct (`Open Design`, `Open Design Beta`, `Open Design Preview`). Não há flow de identidade compartilhada entre canais.

Autorização interna por boundary:

- `apps/web/**` não pode falar com `apps/daemon/src/**` diretamente — só via HTTP.
- Business code não pode consultar `runtime.mode`/`namespace`/`ipc`/`source`; esse contexto fica em `apps/<app>/sidecar/` ou wrapper desktop.
- `packages/contracts` não pode tocar Node fs/process, browser, SQLite, daemon internals ou sidecar control-plane.
- `PackagedPathAccessError` (`apps/packaged/src/launch.ts:10`) é emitido quando paths empacotados saem do escopo namespace permitido.

## Secrets & Sensitive Data

**Locais canônicos**:

- `.od/media-config.json` — credenciais de media providers (renderização). Override estreito por `OD_MEDIA_CONFIG_DIR`.
- `.od/app.sqlite` — pode conter strings sensíveis em projetos / runs. Override por `OD_DATA_DIR` (modules Nix usam isso para apontar para diretório gravável quando a install root é read-only).
- Tokens de agent CLI — gerenciados pelo próprio CLI do agente (e.g. `~/.claude/`), não pelo Open Design.
- OAuth state do MCP — em memória (`PendingAuthCache`); refresh tokens persistidos pelo MCP server config.
- GitHub PATs / tokens de R2 — fora do repo, em ambiente do release engineer.

**Classificação e tratamento**:

- **Confidential** (`media-config.json`, OAuth tokens, GitHub PATs): nunca committar, nunca incluir em screenshots de PR, nunca colar em logs.
- **Sensitive** (`app.sqlite`, runs em `projects/<id>/`, prompts ao agente): ficam locais; não há upload sem opt-in explícito (`S3ProjectStorage` é opt-in).
- **Public** (artefatos publicados em R2): passam por `ArtifactPublicationBlockedError` / `ArtifactRegressionError` / `ArtifactManifestInvalidError` / `ArtifactManifestRequiredError` em `apps/daemon/src/artifact-*.ts` para barrar publicação de conteúdo malformado ou regressivo.

**Não-commit obrigatório** (gitignored):

- `.od/`, `.tmp/`, Playwright reports e quaisquer scratch dirs de agente — listados em `AGENTS.md` § Inactive or placeholder directories como runtime data que tem que ficar fora do git.
- `.env`, `credentials.json`, qualquer arquivo com prefixo de credential.

**Política de log**:

- Não logue `media-config.json` cru.
- Não logue conteúdo de `tool_result` blocks ou prompts inteiros em INFO; use DEBUG namespace-scoped (`pnpm tools-dev logs --namespace <ns>` para inspeção).
- Logs de daemon devem ficar sob `.tmp/tools-dev/<namespace>/...` em dev; em packaged, namespace-scoped fora de paths embedando porta.

**Rotação**:

- Tokens MCP rotacionam pela cadência do server externo; o daemon não força rotação.
- Para releases, scripts em `scripts/release-*.ts` validam metadata (`ParsedStableVersion`, `StableNightlyValidation`, `ParsedPreviewMetadata`, `ParsedBetaMetadata`) — bloqueia tagging com versão/canal inconsistente.

**Encryption**:

- Sem encryption-at-rest custom no `.od/app.sqlite`; depende do filesystem do usuário (FileVault/BitLocker/LUKS) para repouso.
- IPC sockets restritos a permissão de usuário em `/tmp/`.

## Compliance & Policies

- **Apache-2.0** — `LICENSE` na raiz. Contribuições aceitas sob a mesma licença; PRIVACY.md cobre coleta opcional.
- **Privacy**: `PRIVACY.md` no root descreve coleta opcional (telemetria via `apps/telemetry-worker`, opt-in).
- **Git commit policy**: sem `Co-authored-by` trailers em commits — política explícita em `AGENTS.md` (§ Git commit policy). Co-author metadata pode mascarar origem em audits e abrir caminho de spoofing.
- **Channel identity**: `AGENTS.md` § Release channel model — beta DMGs/MSIs **não podem** se chamar `Open Design.app` ou bater chave de uninstall que pareça stable. Windows beta validation precisa do namespace real `release-beta-win`.
- **PR template forbidden surfaces**: ressuscitar `apps/nextjs`, restaurar `packages/shared`, criar root `pnpm dev`/`start`/`build`/`test` — tudo flag de `pnpm tools-pr` como forbidden surface.
- **Security review** — disponível via skill `/security-review` (no plugin DevFlow/Claude harness). Roda OWASP-style review sobre diff atual, classifica severidade. Use antes de mergear PRs que tocam: routes HTTP, runtime/spawn, storage, OAuth, MCP, secrets handling, sidecar IPC, packaging.
- **Code review**: `docs/code-review-guidelines.md` é standard repository-wide. Blocking feedback deve focar em correctness, segurança/secrets, integridade de dados, violação de boundary, quebra de contract/migration, validation ausente ou risco de maintainability.
- **Issue-first** para features não-triviais (vide `CONTRIBUTING.md`).
- **Bug-fix com red spec** — bug PRs precisam linkar test red em `main` e green no branch (`AGENTS.md` § Bug follow-up workflow).
- **Supply chain**:
  - Dependências controladas via `pnpm.overrides` e `onlyBuiltDependencies` em `package.json`.
  - `pnpm-lock.yaml` é o lockfile único; mudanças exigem `pnpm nix:update-hash` para o flake.
  - Native binaries (`better-sqlite3`, `electron`, `sharp`, `esbuild`, `protobufjs`, `core-js`, `electron-winstaller`) na allowlist `onlyBuiltDependencies` — outros não rodam build scripts.
  - `pnpm guard` aplica style policy, dependency spec, JS allowlist (em `scripts/guard.ts`).

## Incident Response

- **Triagem**: reporte vulnerabilidades em `SECURITY.md` (se presente) ou abra issue privado pelo `gh`. Não abra issue público antes de coordenação.
- **Containment local**: `pnpm tools-dev stop` derruba o stack; remova/rotacione tokens em `.od/media-config.json` se houver suspeita de exposure.
- **Containment de release**: para canais comprometidos, despublique no R2 + rote tags via `scripts/release-*.ts`. Stable depende de nightly — se nightly contaminado, stable não promove.
- **Forensics local**: `pnpm tools-dev logs --namespace <ns> --json` + arquivos sob `.tmp/tools-dev/<namespace>/...` (ou paths packaged namespace-scoped). Sem PII em logs por design.
- **Audit de PR comprometido**: `pnpm tools-pr view <num> --json` + `pnpm tools-pr classify <num>` listam tags factuais (`bot-only-approval`, `unresolved-changes-requested`, `stale-approval`, `org-member`, etc.). Maintainers podem fechar PR não-salvageable.
- **Pós-incidente**: registre ADR em `docs/` (ou via skill `devflow:devflow-adr`) descrevendo causa raiz e mudança preventiva. Atualize este documento se nova convenção emergir.

Relacionados: [Arquitetura](./architecture.md), [Development Workflow](./development-workflow.md), [Data Flow](./data-flow.md).
