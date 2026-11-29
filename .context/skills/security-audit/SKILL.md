---
type: skill
name: Security Audit
description: Review code and infrastructure for security weaknesses. Use when Reviewing code for security vulnerabilities, Assessing authentication/authorization, or Checking for OWASP top 10 issues
skillSlug: security-audit
phases: [R, V]
generated: 2026-05-23
status: filled
scaffoldVersion: "2.0.0"
---

## When to Use

Acione esta skill em PRs/áreas com superfície sensível no Open Design. Casos típicos:

- Mudança em armazenamento de credenciais (`.od/media-config.json`, `OD_MEDIA_CONFIG_DIR`, `OD_DATA_DIR`).
- Novo endpoint em `apps/daemon/src/*-routes.ts` (cuidar de validação de input, auth posture, exposição de dados).
- Fluxo OAuth/MCP/agent adapter (`apps/daemon/src/agents.ts`, `apps/daemon/src/mcp-*`).
- Adicionar/alterar runtime do sidecar — stamps, namespace, IPC.
- Updater packaged (canais beta/preview/stable, registro de uninstall Windows).
- Atualizações em deps de root `package.json` (cobre supply chain).
- Skill nova que aciona binários externos ou consome credenciais.

Não use para revisão de UX/UI sem impacto em dado sensível.

## Instructions

1. **Mapa de superfícies sensíveis no repo:**
   - **Credenciais** — `.od/media-config.json`; precedência `OD_MEDIA_CONFIG_DIR > OD_DATA_DIR > <projectRoot>/.od`.
   - **HTTP boundary** — `apps/daemon/src/*-routes.ts`.
   - **Sidecar/IPC** — `packages/sidecar`, `packages/sidecar-proto`, sockets em `/tmp/open-design/ipc/<namespace>/<app>.sock`.
   - **SQLite** — `.od/app.sqlite` (defaults), `OD_DATA_DIR` relocaliza tudo.
   - **Packaged updater** — `tools/pack` (canais distintos: beta, nightly, preview, stable; identidade `Open Design` / `Open Design Beta` / `Open Design Preview`).
   - **MCP tools** — `write_file`, `delete_file`, `delete_project` (PR #2416) — atenção a path traversal e escopo.
2. **Segredos no diff.** Bloqueie se aparecer:
   - Conteúdo de `media-config.json` commitado.
   - Token, API key, OAuth client secret hard-coded.
   - `.env` ou `.env.local` adicionado fora de `.gitignore`.
   - Log emitindo prompt completo, token, ou conteúdo de credencial.
3. **Path/data boundary.** Toda escrita de runtime fica sob `<projectRoot>/.tmp/<source>/<namespace>/` (default) ou `OD_DATA_DIR` (override). Path divergente = block. MCP `write_file` precisa escopar dentro do project root ativo — bloqueie escapes (`../../etc/passwd`, paths absolutos arbitrários).
4. **Authorization posture.**
   - Daemon é privileged local, mas continua valendo: rotas DELETE/POST devem validar ownership do projeto/run referenciado.
   - Sidecar IPC namespace-scoped: stamp 5-field é a barreira (`app`, `mode`, `namespace`, `ipc`, `source`).
   - Updater valida identidade de canal — Windows beta usa namespace real `release-beta-win`, nunca namespace local "beta-like" que reuse a uninstall registry key do real.
5. **Input validation.**
   - JSON request bodies passam por validação de shape (ideal: type guard derivado de `packages/contracts`).
   - File-system inputs (`POST /api/runs/...` com path, MCP file tools) recusam path traversal.
   - Prompt-file `--prompt-file <path|->` aceita stdin (`-`) ou file path — recuse paths fora de project ou globs amplos.
6. **OWASP top 10 — checagem rápida:**
   - A01 Broken Access Control — endpoints + IPC respeitam scope.
   - A02 Cryptographic Failures — credenciais nunca em log/diff/test fixture.
   - A03 Injection — parametrizar SQL (better-sqlite3 prepared statements), nunca string interpolation.
   - A05 Security Misconfig — `media-config.json` permissões; `OD_DATA_DIR` writable.
   - A07 Identification & Auth — agent adapters validam keys necessárias.
   - A08 Software & Data Integrity — packaged updater valida assinatura/canal.
   - A09 Logging Failures — logs nunca vazam prompt/token/credencial.
   - A10 SSRF — daemon faz outbound apenas para providers explicitamente configurados; sem auto-network/telemetry/phone-home (regra `CONTRIBUTING.md` "What we don't accept").
7. **Dependency review.** Nova entrada em **root** `package.json` exige parágrafo "o que ganhamos vs. bytes que adicionamos" (regra `CONTRIBUTING.md`). Workspace packages estão fora desse escrutínio.
8. **Capability exposure consistency.** Gap entre UI e CLI cria inconsistência de attack surface — se CLI expõe operação destrutiva sem confirmation que a UI tem, é vulnerabilidade.
9. **Severity classification.**
   - **Critical** — credencial vazada, RCE potencial, auth bypass.
   - **High** — path traversal, injection, exposição de dados não-owned.
   - **Medium** — log leak parcial, ausência de rate-limit em endpoint público.
   - **Low** — hardening (security headers, CSP) com baixa exploração prática.
10. **Documente findings** com path:linha, severity, fix mínimo aceitável.

## Examples

**Critical — credencial committada:**

```
## Critical
1. apps/daemon/tests/fixtures/media-config.json committed
   - File contains real OPENAI_API_KEY ("sk-...")
   - Fix: remove file, rotate the key, add to .gitignore,
     replace with redacted fixture using a placeholder.
   - Reference: AGENTS.md "Where is data written?" — media-config.json
     is local-only credential storage.
```

**High — path traversal em MCP write_file:**

```
## High
2. apps/daemon/src/mcp-tools/write-file.ts:42
   - `path.join(projectRoot, userPath)` doesn't validate `userPath`
     escapes (`../../...`).
   - Fix: resolve and assert `resolved.startsWith(projectRoot)` after
     normalization; reject otherwise.
   - Reference: PR #2416 introduced these tools; threat model relies
     on project-scoped writes only.
```

**Medium — log leak:**

```
## Medium
3. apps/daemon/src/runs-routes.ts:127
   - `console.log('payload', body)` includes raw tool_result content
     which may contain user-pasted secrets.
   - Fix: redact or drop body from logs; keep only run id + size.
```

**Low — security header em web:**

```
## Low
4. apps/web missing CSP header for inline iframe srcDoc bridges
   - Currently relies on origin check; consider explicit CSP that
     allows the bridge messages while disallowing other inline scripts.
```

## Guidelines

- **OD é local-first.** Sem telemetry/analytics/phone-home — bloqueie qualquer outbound não explícito (`CONTRIBUTING.md` "What we don't accept").
- **`media-config.json` nunca commitado.** Verifique fixtures.
- **Stamps sidecar 5 campos.** Stamps com 6º campo são vetor de confusão entre namespaces.
- **Updater Windows beta usa namespace real `release-beta-win`** — não permita "beta-like" local que colida com uninstall registry do real.
- **Packaged identity por canal.** `Open Design`, `Open Design Beta`, `Open Design Preview` — DMG beta não pode shipar bundle `Open Design.app`.
- **Logs sob `.tmp/<source>/<namespace>/`** — log fora desse escopo é red flag.
- **Sem `Co-authored-by`** em commits de security fix (política raiz).
- **Severity é documentada** — toda finding tem level + fix mínimo.
- **Nova dep root** exige parágrafo de justificativa (bytes vs. ganho).
- **Capability exposure** — gap entre UI e CLI vira surface inconsistente; trate como bug de security se a operação for destrutiva.
- **Path traversal** sempre valida `resolved.startsWith(projectRoot)` após `path.resolve`.
- **Prepared statements** em SQLite — sem string interpolation.

## Resource Strategy

- `scripts/` para checagens determinísticas (grep por padrões de token, audit de fixtures).
- `references/` para checklist OWASP × Open Design surface (long-form, fora do `SKILL.md`).
- `assets/` raramente.
- Link cruzado para `docs/architecture.md` em vez de duplicar threat model.
