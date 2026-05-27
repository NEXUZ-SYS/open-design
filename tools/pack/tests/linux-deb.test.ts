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

  it("uses packageCategory 'misc' (Debian Section) and priority 'optional'", () => {
    expect(DEB_DEFAULTS.packageCategory).toBe("misc");
    expect(DEB_DEFAULTS.priority).toBe("optional");
  });

  it("declares a maintainer in Debian Name <email> form (required by deb metadata)", () => {
    expect(DEB_DEFAULTS.maintainer).toMatch(/.+ <.+@.+>/);
  });
});

import { postinstHandlesChromeSandbox, assertChromeSandboxHandledByPostinst } from "../src/linux-deb.js";

describe("postinstHandlesChromeSandbox (pure)", () => {
  it("accepts a postinst with chmod 4755 on a single-quoted chrome-sandbox path", () => {
    const postinst = `chmod 4755 '/opt/Open Design/chrome-sandbox' || true\n`;
    expect(postinstHandlesChromeSandbox(postinst)).toBe(true);
  });

  it("accepts a postinst with chmod 4755 on a double-quoted chrome-sandbox path", () => {
    const postinst = `chmod 4755 "/opt/Open Design/chrome-sandbox"\n`;
    expect(postinstHandlesChromeSandbox(postinst)).toBe(true);
  });

  it("accepts a postinst with chmod 4755 on an unquoted chrome-sandbox path", () => {
    const postinst = `chmod 4755 /opt/AnotherApp/chrome-sandbox\n`;
    expect(postinstHandlesChromeSandbox(postinst)).toBe(true);
  });

  it("rejects a postinst that only chmods 0755 (no SUID branch)", () => {
    const postinst = `chmod 0755 '/opt/Open Design/chrome-sandbox'\n`;
    expect(postinstHandlesChromeSandbox(postinst)).toBe(false);
  });

  it("rejects a postinst that chmods 4755 on a different file", () => {
    const postinst = `chmod 4755 '/opt/Open Design/something-else'\n`;
    expect(postinstHandlesChromeSandbox(postinst)).toBe(false);
  });

  it("rejects an empty postinst", () => {
    expect(postinstHandlesChromeSandbox("")).toBe(false);
  });
});

describe("assertChromeSandboxHandledByPostinst", () => {
  it("does not throw when postinst contains chmod 4755 on chrome-sandbox", async () => {
    const fakeRead = async () => `chmod 4755 '/opt/Open Design/chrome-sandbox' || true\n`;
    await expect(
      assertChromeSandboxHandledByPostinst("/fake/path/open-design.deb", { readPostinst: fakeRead }),
    ).resolves.toBeUndefined();
  });

  it("throws when postinst is missing the chmod 4755 line", async () => {
    const fakeRead = async () => `chmod 0755 '/opt/Open Design/chrome-sandbox'\n`;
    await expect(
      assertChromeSandboxHandledByPostinst("/fake/path/open-design.deb", { readPostinst: fakeRead }),
    ).rejects.toThrow(/chmod 4755/);
  });

  it("throws when postinst cannot be read", async () => {
    const fakeRead = async () => {
      throw new Error("control archive missing");
    };
    await expect(
      assertChromeSandboxHandledByPostinst("/fake/path/open-design.deb", { readPostinst: fakeRead }),
    ).rejects.toThrow(/failed to read postinst/);
  });
});

import {
  buildDebBuilderConfig,
  type BuildDebBuilderConfigInput,
  type DebBuilderConfig,
} from "../src/linux-deb.js";

function makeBuildInput(): BuildDebBuilderConfigInput {
  return {
    config: {
      electronDistPath: "/cache/electron-dist",
      electronVersion: "v34.0.1",
      portable: false,
      roots: { runtime: { namespaceBaseRoot: "/tmp/od-base" } },
    },
    paths: {
      appBuilderOutputRoot: "/out/builder",
      assembledAppRoot: "/out/assembled",
      packagedConfigPath: "/out/open-design-config.json",
      resourceRoot: "/out/resources/open-design",
    },
    packageName: "open-design",
    packagedVersion: "0.8.0",
    productDescription: "Open Design — local-first design product.",
  } as BuildDebBuilderConfigInput;
}

describe("buildDebBuilderConfig", () => {
  it("returns a DebBuilderConfig with linux.target = ['deb']", () => {
    const cfg: DebBuilderConfig = buildDebBuilderConfig(makeBuildInput());
    expect(cfg.linux.target).toEqual(["deb"]);
  });

  it("sets extraMetadata.installSource to 'deb' (load-bearing for runtime refuse-mode)", () => {
    const cfg = buildDebBuilderConfig(makeBuildInput());
    expect(cfg.extraMetadata.installSource).toBe("deb");
  });

  it("uses PRODUCT_NAME for productName and executableName", () => {
    const cfg = buildDebBuilderConfig(makeBuildInput());
    expect(cfg.productName).toBe("Open Design");
    expect(cfg.executableName).toBe("Open Design");
  });

  it("propagates the resolved packageName into deb.packageName", () => {
    const cfg = buildDebBuilderConfig(makeBuildInput());
    expect(cfg.deb.packageName).toBe("open-design");
  });

  it("sets deb.packageCategory='misc' and deb.priority='optional' from DEB_DEFAULTS (electron-builder maps packageCategory → Debian Section)", () => {
    const cfg = buildDebBuilderConfig(makeBuildInput());
    expect(cfg.deb.packageCategory).toBe("misc");
    expect(cfg.deb.priority).toBe("optional");
  });

  it("forwards DEB_DEFAULTS.depends into deb.depends (versioned bounds present)", () => {
    const cfg = buildDebBuilderConfig(makeBuildInput());
    expect(cfg.deb.depends.find((d) => d.startsWith("libnss3"))).toBe("libnss3 (>= 3.49)");
    expect(cfg.deb.depends.find((d) => d.startsWith("libgtk-3-0"))).toBe("libgtk-3-0 (>= 3.24)");
  });

  it("strips a 'v' prefix from electronVersion", () => {
    const input = makeBuildInput();
    input.config.electronVersion = "v34.0.1";
    expect(buildDebBuilderConfig(input).electronVersion).toBe("34.0.1");
  });

  it("leaves an already-clean electronVersion intact (no-prefix branch)", () => {
    const input = makeBuildInput();
    input.config.electronVersion = "34.0.1";
    expect(buildDebBuilderConfig(input).electronVersion).toBe("34.0.1");
  });

  it("uses the Debian-conformant artifactName template", () => {
    const cfg = buildDebBuilderConfig(makeBuildInput());
    expect(cfg.artifactName).toBe("${name}_${version}_${arch}.${ext}");
  });

  it("includes odToolsPackRuntimeRoot when portable=false", () => {
    const input = makeBuildInput();
    input.config.portable = false;
    const cfg = buildDebBuilderConfig(input);
    expect(cfg.extraMetadata.odToolsPackRuntimeRoot).toBe("/tmp/od-base");
  });

  it("omits odToolsPackRuntimeRoot when portable=true", () => {
    const input = makeBuildInput();
    input.config.portable = true;
    const cfg = buildDebBuilderConfig(input);
    expect(cfg.extraMetadata.odToolsPackRuntimeRoot).toBeUndefined();
  });
});
