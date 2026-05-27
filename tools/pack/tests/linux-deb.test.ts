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
