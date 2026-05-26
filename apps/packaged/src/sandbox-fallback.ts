import { dirname, join } from "node:path";

export type SandboxFallbackContext = {
  platform: NodeJS.Platform;
  electronExePath: string;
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

  let stat: { mode: number; uid: number } | null;
  try {
    stat = await ctx.statFile(sandboxHelperPath);
  } catch {
    return { applied: true, reason: "stat-failed", sandboxHelperPath };
  }

  if (stat === null) {
    return { applied: true, reason: "sandbox-helper-missing", sandboxHelperPath };
  }

  const hasSuid = (stat.mode & SUID_BIT) !== 0;
  const ownedByRoot = stat.uid === 0;
  if (!hasSuid || !ownedByRoot) {
    return { applied: true, reason: "sandbox-helper-not-suid-root", sandboxHelperPath };
  }

  return { applied: false, reason: "sandbox-helper-ok", sandboxHelperPath };
}
