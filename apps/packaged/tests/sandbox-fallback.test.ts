import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({
  app: {},
}));

import {
  type SandboxFallbackContext,
  shouldFallbackToNoSandbox,
} from "../src/sandbox-fallback.js";

const SUID_BIT = 0o4000;

function makeStatOk(mode: number, uid: number): SandboxFallbackContext["statFile"] {
  return async () => ({ mode, uid });
}

function makeStatMissing(): SandboxFallbackContext["statFile"] {
  return async () => null;
}

function makeStatThrow(): SandboxFallbackContext["statFile"] {
  return async () => {
    throw new Error("boom");
  };
}

describe("shouldFallbackToNoSandbox", () => {
  it("does not apply on non-linux platforms", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "darwin",
      electronExePath: "/Applications/Electron.app/Contents/MacOS/Electron",
      statFile: makeStatOk(SUID_BIT | 0o755, 0),
    });
    expect(result).toEqual({ applied: false, reason: "not-linux", sandboxHelperPath: null });
  });

  it("does not apply on win32", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "win32",
      electronExePath: "C:\\Program Files\\Open Design\\Open Design.exe",
      statFile: makeStatMissing(),
    });
    expect(result.applied).toBe(false);
    expect(result.reason).toBe("not-linux");
  });

  it("applies when chrome-sandbox helper is missing on linux", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/opt/Open Design/Open Design",
      statFile: makeStatMissing(),
    });
    expect(result.applied).toBe(true);
    expect(result.reason).toBe("sandbox-helper-missing");
    expect(result.sandboxHelperPath).toBe("/opt/Open Design/chrome-sandbox");
  });

  it("applies when chrome-sandbox lacks the SUID bit", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/opt/Open Design/Open Design",
      statFile: makeStatOk(0o755, 0),
    });
    expect(result.applied).toBe(true);
    expect(result.reason).toBe("sandbox-helper-not-suid-root");
  });

  it("applies when chrome-sandbox has SUID but is not owned by root", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/opt/Open Design/Open Design",
      statFile: makeStatOk(SUID_BIT | 0o755, 1000),
    });
    expect(result.applied).toBe(true);
    expect(result.reason).toBe("sandbox-helper-not-suid-root");
  });

  it("does NOT apply when chrome-sandbox has SUID and is owned by root", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/opt/Open Design/Open Design",
      statFile: makeStatOk(SUID_BIT | 0o755, 0),
    });
    expect(result.applied).toBe(false);
    expect(result.reason).toBe("sandbox-helper-ok");
  });

  it("applies (defensive) when stat throws unexpectedly", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/opt/Open Design/Open Design",
      statFile: makeStatThrow(),
    });
    expect(result.applied).toBe(true);
    expect(result.reason).toBe("stat-failed");
  });

  it("resolves chrome-sandbox sibling path relative to electronExePath dirname", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/tmp/.mount_Open AbC/Open Design",
      statFile: makeStatOk(0o755, 0),
    });
    expect(result.sandboxHelperPath).toBe("/tmp/.mount_Open AbC/chrome-sandbox");
  });
});

describe("shouldFallbackToNoSandbox — installSource=deb", () => {
  it("returns refuse=true when deb-installed and sandbox helper is missing", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/opt/Open Design/Open Design",
      installSource: "deb",
      statFile: async () => null,
    });
    expect(result.refuse).toBe(true);
    expect(result.applied).toBe(false);
    expect(result.reason).toBe("sandbox-helper-missing");
  });

  it("returns refuse=true when deb-installed and SUID is missing", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/opt/Open Design/Open Design",
      installSource: "deb",
      statFile: async () => ({ mode: 0o755, uid: 0 }),
    });
    expect(result.refuse).toBe(true);
    expect(result.applied).toBe(false);
    expect(result.reason).toBe("sandbox-helper-not-suid-root");
  });

  it("does NOT refuse when deb-installed and SUID is correct", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/opt/Open Design/Open Design",
      installSource: "deb",
      statFile: async () => ({ mode: 0o4000 | 0o755, uid: 0 }),
    });
    expect(result.refuse).toBeFalsy();
    expect(result.applied).toBe(false);
    expect(result.reason).toBe("sandbox-helper-ok");
  });

  it("does NOT refuse when installSource is absent (AppImage path) — silent --no-sandbox applies as before", async () => {
    const result = await shouldFallbackToNoSandbox({
      platform: "linux",
      electronExePath: "/tmp/.mount_Open AbC/Open Design",
      statFile: async () => ({ mode: 0o755, uid: 0 }),
    });
    expect(result.refuse).toBeFalsy();
    expect(result.applied).toBe(true);
    expect(result.reason).toBe("sandbox-helper-not-suid-root");
  });
});
