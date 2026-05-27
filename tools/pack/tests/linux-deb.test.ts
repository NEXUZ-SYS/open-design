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
