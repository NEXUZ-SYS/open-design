import { dirname, join } from "node:path";

export type SandboxFallbackContext = {
  platform: NodeJS.Platform;
  electronExePath: string;
  /**
   * Provenance of this install, read from `extraMetadata.installSource` in the
   * packaged app's `package.json`. When set to `"deb"`, the runtime refuses to
   * silently downgrade to `--no-sandbox` if the sandbox helper is broken — the
   * host surfaces an error dialog and exits instead, so packaging regressions
   * are not masked. AppImage builds keep the existing silent fallback because
   * mounting a SUID binary inside a FUSE image is not guaranteed.
   */
  installSource?: "deb" | "appimage";
  statFile: (path: string) => Promise<{ mode: number; uid: number } | null>;
};

export type SandboxFallbackReason =
  | "not-linux"
  | "sandbox-helper-missing"
  | "sandbox-helper-not-suid-root"
  | "sandbox-helper-ok"
  | "stat-failed";

export type SandboxFallbackResult = {
  applied: boolean;
  /**
   * Set to `true` when the install provenance (`installSource: "deb"`) requires
   * the host to surface an error dialog and exit instead of silently appending
   * `--no-sandbox`. The host MUST NOT call `appendSwitch("no-sandbox")` on this
   * path. `applied` is `false` whenever `refuse` is `true`.
   */
  refuse?: boolean;
  reason: SandboxFallbackReason;
  sandboxHelperPath: string | null;
};

const SUID_BIT = 0o4000;

export async function shouldFallbackToNoSandbox(
  ctx: SandboxFallbackContext,
): Promise<SandboxFallbackResult> {
  if (ctx.platform !== "linux") {
    return { applied: false, reason: "not-linux", sandboxHelperPath: null };
  }

  const sandboxHelperPath = join(dirname(ctx.electronExePath), "chrome-sandbox");
  const isDebInstall = ctx.installSource === "deb";

  let stat: { mode: number; uid: number } | null;
  try {
    stat = await ctx.statFile(sandboxHelperPath);
  } catch {
    return isDebInstall
      ? { applied: false, refuse: true, reason: "stat-failed", sandboxHelperPath }
      : { applied: true, reason: "stat-failed", sandboxHelperPath };
  }

  if (stat === null) {
    return isDebInstall
      ? { applied: false, refuse: true, reason: "sandbox-helper-missing", sandboxHelperPath }
      : { applied: true, reason: "sandbox-helper-missing", sandboxHelperPath };
  }

  const hasSuid = (stat.mode & SUID_BIT) !== 0;
  const ownedByRoot = stat.uid === 0;
  if (!hasSuid || !ownedByRoot) {
    return isDebInstall
      ? { applied: false, refuse: true, reason: "sandbox-helper-not-suid-root", sandboxHelperPath }
      : { applied: true, reason: "sandbox-helper-not-suid-root", sandboxHelperPath };
  }

  return { applied: false, reason: "sandbox-helper-ok", sandboxHelperPath };
}
