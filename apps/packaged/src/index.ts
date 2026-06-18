import {
  APP_KEYS,
  OPEN_DESIGN_SIDECAR_CONTRACT,
  SIDECAR_MODES,
  SIDECAR_SOURCES,
  type SidecarStamp,
} from "@open-design/sidecar-proto";
import {
  bootstrapSidecarRuntime,
  createSidecarLaunchEnv,
  resolveAppIpcPath,
} from "@open-design/sidecar";
import { readProcessStamp } from "@open-design/platform";
import { readFileSync } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { app, dialog } from "electron";

import { readPackagedConfig } from "./config.js";
import { shouldFallbackToNoSandbox } from "./sandbox-fallback.js";
import { writePackagedDesktopIdentity } from "./identity.js";
import {
  PackagedPathAccessError,
  applyPackagedElectronPathOverrides,
  ensurePackagedNamespacePaths,
} from "./launch.js";
import {
  attachPackagedDesktopProcessLogging,
  createPackagedDesktopLogger,
  type PackagedDesktopLogger,
} from "./logging.js";
import { resolvePackagedNamespacePaths } from "./paths.js";
import { packagedEntryUrl, registerOdProtocol } from "./protocol.js";
import { startPackagedSidecars } from "./sidecars.js";

let packagedLogger: PackagedDesktopLogger | null = null;

/**
 * Packaged startup timeout handed to `runDesktopMain` via
 * `DesktopRuntimeOptions.startupDeadlineMs`. If the app URL has not loaded
 * within this many ms (or after the desktop runtime's MAX_LOAD_FAILURES load
 * failures), the window swaps to the error splash with a Restart button.
 * tools-dev omits this so a slow Next.js compile never false-positives.
 */
export const PACKAGED_STARTUP_DEADLINE_MS = 30000;

function createPackagedDesktopStamp(namespace: string): SidecarStamp {
  return {
    app: APP_KEYS.DESKTOP,
    ipc: resolveAppIpcPath({
      app: APP_KEYS.DESKTOP,
      contract: OPEN_DESIGN_SIDECAR_CONTRACT,
      namespace,
    }),
    mode: SIDECAR_MODES.RUNTIME,
    namespace,
    source: SIDECAR_SOURCES.PACKAGED,
  };
}

function applyLaunchEnv(base: string, stamp: SidecarStamp): void {
  const env = createSidecarLaunchEnv({
    base,
    contract: OPEN_DESIGN_SIDECAR_CONTRACT,
    stamp,
  });

  for (const [key, value] of Object.entries(env)) {
    if (value != null) process.env[key] = value;
  }
}

function readInstallSourceFromAppPackage(): "deb" | "appimage" | undefined {
  try {
    // `app.getAppPath()` resolves to the directory containing the packaged
    // app's `package.json`. `extraMetadata.installSource` is injected by
    // electron-builder (see `buildDebBuilderConfig` in `tools/pack/src/linux-deb.ts`).
    // Read synchronously because this runs BEFORE `app.whenReady()` — switching
    // command-line flags after Chromium boots is too late.
    const pkgPath = join(app.getAppPath(), "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { installSource?: unknown };
    if (pkg.installSource === "deb" || pkg.installSource === "appimage") {
      return pkg.installSource;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

async function applyLinuxSandboxFallback(): Promise<void> {
  const installSource = readInstallSourceFromAppPackage();
  const decision = await shouldFallbackToNoSandbox({
    platform: process.platform,
    electronExePath: process.execPath,
    installSource,
    statFile: async (path) => {
      try {
        const s = await stat(path);
        return { mode: s.mode, uid: s.uid };
      } catch {
        return null;
      }
    },
  });
  if (decision.refuse) {
    // .deb install path: do NOT silently downgrade to --no-sandbox. Surface a
    // dialog and exit so the regression (broken SUID after dpkg install) is
    // visible to the user and to packaging maintainers.
    const helper = decision.sandboxHelperPath ?? "(unknown)";
    const remediation =
      `Open Design cannot start: the chrome-sandbox helper is missing the SUID root permission.\n\n` +
      `Reason: ${decision.reason}.\n` +
      `Helper path: ${helper}.\n\n` +
      `Repair with:\n` +
      `  sudo chown root:root "${helper}"\n` +
      `  sudo chmod 4755 "${helper}"\n\n` +
      `If this just happened after a fresh install, please report the regression — the .deb shipped with these permissions and dpkg should have preserved them.`;
    try {
      dialog.showErrorBox("Open Design — sandbox unavailable", remediation);
    } catch {
      // Dialog may fail in headless environments; fall through to stderr + exit.
    }
    process.stderr.write(
      `[open-design] linux sandbox unavailable (${decision.reason}); ` +
        `refusing to launch because this build was installed via .deb. ` +
        `Repair chrome-sandbox at ${helper} (chown root:root + chmod 4755) ` +
        `or reinstall the package.\n`,
    );
    process.exit(1);
  }
  if (decision.applied) {
    app.commandLine.appendSwitch("no-sandbox");
    process.stderr.write(
      `[open-design] linux sandbox unavailable (${decision.reason}); ` +
        `launching with --no-sandbox. Run 'pnpm tools-pack linux install' ` +
        `or chmod 4755 ${decision.sandboxHelperPath ?? "chrome-sandbox"} as root ` +
        `to restore the sandbox.\n`,
    );
  }
}

async function main(): Promise<void> {
  await applyLinuxSandboxFallback();
  const config = await readPackagedConfig();
  const argvStamp = readProcessStamp(process.argv.slice(1), OPEN_DESIGN_SIDECAR_CONTRACT);
  const namespace = argvStamp?.namespace ?? config.namespace;
  const paths = resolvePackagedNamespacePaths(config, namespace);
  const stamp = argvStamp ?? createPackagedDesktopStamp(namespace);

  await ensurePackagedNamespacePaths(paths);
  packagedLogger = createPackagedDesktopLogger(paths);
  attachPackagedDesktopProcessLogging({ logger: packagedLogger, paths, stamp });
  applyPackagedElectronPathOverrides(paths);
  const identity = await writePackagedDesktopIdentity({ paths, stamp });
  await app.whenReady();

  applyLaunchEnv(paths.runtimeRoot, stamp);

  const runtime = bootstrapSidecarRuntime(stamp, process.env, {
    app: APP_KEYS.DESKTOP,
    base: paths.runtimeRoot,
    contract: OPEN_DESIGN_SIDECAR_CONTRACT,
  });

  const sidecars = await startPackagedSidecars(runtime, paths, {
    appVersion: config.appVersion,
    daemonCliEntry: config.daemonCliEntry,
    daemonSidecarEntry: config.daemonSidecarEntry,
    nodeCommand: config.nodeCommand,
    telemetryRelayUrl: config.telemetryRelayUrl,
    posthogKey: config.posthogKey,
    posthogHost: config.posthogHost,
    // PR #974 round-5 (lefarcen P2): the Electron entry runs desktop
    // main alongside the daemon, so the import-folder gate must be
    // pinned ON from request 0. See `apps/packaged/src/headless.ts` for
    // the daemon+web-only counterpart that passes `false`.
    requireDesktopAuth: true,
    webSidecarEntry: config.webSidecarEntry,
    webStandaloneRoot: config.webStandaloneRoot,
    webOutputMode: config.webOutputMode,
  });
  registerOdProtocol(sidecars.web.url ?? "http://127.0.0.1:0");

  const { runDesktopMain } = await import("@open-design/desktop/main");
  await runDesktopMain(runtime, {
    async beforeShutdown() {
      try {
        await sidecars.close();
      } finally {
        await identity.close();
      }
    },
    async discoverWebUrl() {
      return packagedEntryUrl();
    },
    // Round-7 (lefarcen P2 @ runtime.ts:336): packaged main-process
    // fetch targets the daemon sidecar's real http URL — never the
    // od://app/ renderer URL, which Node/undici cannot resolve through
    // Electron's protocol handler.
    async discoverDaemonUrl() {
      return sidecars.daemon.url;
    },
    preloadPath: join(app.getAppPath(), "preload.cjs"),
    startupDeadlineMs: PACKAGED_STARTUP_DEADLINE_MS,
    update: {
      currentVersion: config.appVersion,
      downloadRoot: paths.updateRoot,
    },
  });
}

// Only run the packaged entry when launched as the real Electron process.
// Under vitest, importing this module to assert on exported constants must not
// execute main() — it would crash against the mocked `electron` and call
// process.exit(1). VITEST is set by the vitest runner; it is never set in the
// packaged runtime, so production behaviour is preserved exactly.
if (process.env.VITEST == null) {
  void main().catch((error: unknown) => {
    if (error instanceof PackagedPathAccessError) {
      try {
        dialog.showErrorBox(error.title, error.message);
      } catch {
        // Fall through to console logging + process exit.
      }
    }
    packagedLogger?.error("packaged runtime failed", { error });
    console.error("packaged runtime failed", error);
    process.exit(1);
  });
}
