import { describe, expect, it } from "vitest";

import { resolveDebPackageName } from "../src/linux-deb.js";

describe("resolveDebPackageName", () => {
  it("returns 'open-design' for the stable channel", () => {
    expect(resolveDebPackageName("stable")).toBe("open-design");
  });

  it("throws for beta (channel-aware identity deferred — guard against silent stable-namespace collision)", () => {
    expect(() => resolveDebPackageName("beta")).toThrow(/stable/);
  });

  it("throws for preview (channel-aware identity deferred)", () => {
    expect(() => resolveDebPackageName("preview")).toThrow(/stable/);
  });
});

import { DEB_DEFAULTS } from "../src/linux-deb.js";

describe("DEB_DEFAULTS", () => {
  it("declares all the runtime libs Electron requires on Debian", () => {
    const debs = DEB_DEFAULTS.depends.map((d) => d.split(" ")[0]);
    expect(debs).toEqual(
      expect.arrayContaining([
        "libnss3",
        "libgtk-3-0",
        "libnotify4",
        "libxss1",
        "libxtst6",
        "xdg-utils",
        "libatspi2.0-0",
        "libuuid1",
        "libsecret-1-0",
      ]),
    );
  });

  it("pins libnss3 to >= 3.49 (blocks honest-downgrade with known sandbox bypasses)", () => {
    const entry = DEB_DEFAULTS.depends.find((d) => d.startsWith("libnss3"));
    expect(entry).toBe("libnss3 (>= 3.49)");
  });

  it("pins libgtk-3-0 to >= 3.24 (Electron 30+ runtime requirement)", () => {
    const entry = DEB_DEFAULTS.depends.find((d) => d.startsWith("libgtk-3-0"));
    expect(entry).toBe("libgtk-3-0 (>= 3.24)");
  });

  it("uses section 'misc' and priority 'optional'", () => {
    expect(DEB_DEFAULTS.section).toBe("misc");
    expect(DEB_DEFAULTS.priority).toBe("optional");
  });

  it("declares a maintainer in Debian Name <email> form (required by deb metadata)", () => {
    expect(DEB_DEFAULTS.maintainer).toMatch(/.+ <.+@.+>/);
  });
});

import { parseChromeSandboxLine, assertChromeSandboxSuidPreserved } from "../src/linux-deb.js";

describe("parseChromeSandboxLine (pure)", () => {
  it("accepts a well-formed SUID line", () => {
    const line = "-rwsr-xr-x  root/root      15248  2026-05-26 19:46  ./opt/Open Design/chrome-sandbox";
    expect(parseChromeSandboxLine(line)).toEqual({ mode: "-rwsr-xr-x", owner: "root/root" });
  });

  it("returns null for an empty input", () => {
    expect(parseChromeSandboxLine("")).toBeNull();
  });

  it("returns null when the line is missing the chrome-sandbox path", () => {
    expect(parseChromeSandboxLine("-rwsr-xr-x  root/root  …  ./opt/Open Design/Open Design")).toBeNull();
  });
});

describe("assertChromeSandboxSuidPreserved", () => {
  it("does not throw when dpkg-deb output reports -rwsr-xr-x root/root for chrome-sandbox", async () => {
    const fakeDpkg = async () => "-rwsr-xr-x  root/root      15248  ./opt/Open Design/chrome-sandbox\n";
    await expect(
      assertChromeSandboxSuidPreserved("/fake/path/open-design.deb", { runDpkgDeb: fakeDpkg }),
    ).resolves.toBeUndefined();
  });

  it("throws when mode lacks the SUID bit", async () => {
    const fakeDpkg = async () => "-rwxr-xr-x  root/root  ./opt/Open Design/chrome-sandbox\n";
    await expect(
      assertChromeSandboxSuidPreserved("/fake/path/open-design.deb", { runDpkgDeb: fakeDpkg }),
    ).rejects.toThrow(/SUID/);
  });

  it("throws when owner is not root", async () => {
    const fakeDpkg = async () => "-rwsr-xr-x  walterfrey/walterfrey  ./opt/Open Design/chrome-sandbox\n";
    await expect(
      assertChromeSandboxSuidPreserved("/fake/path/open-design.deb", { runDpkgDeb: fakeDpkg }),
    ).rejects.toThrow(/root/);
  });

  it("throws when chrome-sandbox is absent from the deb", async () => {
    const fakeDpkg = async () => "-rwxr-xr-x  root/root  ./opt/Open Design/Open Design\n";
    await expect(
      assertChromeSandboxSuidPreserved("/fake/path/open-design.deb", { runDpkgDeb: fakeDpkg }),
    ).rejects.toThrow(/chrome-sandbox not found/);
  });
});
