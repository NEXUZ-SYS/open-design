import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { buildSharedLinuxBuilderConfig } from "./linux/shared.js";

const execFileAsync = promisify(execFile);

export type DebChannel = "stable";

export function resolveDebPackageName(channel: string): string {
  // Channel-aware .deb package naming (open-design-beta, open-design-preview)
  // is deferred — see docs/superpowers/specs/2026-05-26-linux-deb-build-design.md
  // "Out of scope". The guard here prevents shipping a beta-channel build under
  // the stable apt namespace by accident.
  if (channel !== "stable") {
    throw new Error(
      `resolveDebPackageName: only the 'stable' channel is supported today; got '${channel}'. ` +
        `Channel-aware identity is on the roadmap; until then, --to deb is stable-only.`,
    );
  }
  return "open-design";
}

// Maintainer string uses Debian's required Name <email> form. The AppImage
// equivalent in linux.ts intentionally omits the email because electron-builder's
// AppImage path doesn't validate it; for .deb, dpkg-deb -I rejects a maintainer
// without an email.
export const DEB_DEFAULTS = {
  depends: [
    "libnss3 (>= 3.49)",
    "libgtk-3-0 (>= 3.24)",
    "libnotify4",
    "libxss1",
    "libxtst6",
    "xdg-utils",
    "libatspi2.0-0",
    "libuuid1",
    "libsecret-1-0",
  ],
  section: "misc",
  priority: "optional",
  maintainer: "Open Design Contributors <hello@open-design.io>",
} as const;

export function parseChromeSandboxLine(line: string): { mode: string; owner: string } | null {
  if (!line.includes("/chrome-sandbox")) return null;
  const tokens = line.trim().split(/\s+/);
  if (tokens.length < 2) return null;
  const [mode, owner] = tokens;
  if (!mode || !owner) return null;
  return { mode, owner };
}

export type AssertChromeSandboxOptions = {
  runDpkgDeb?: (debPath: string) => Promise<string>;
};

async function defaultRunDpkgDeb(debPath: string): Promise<string> {
  const { stdout } = await execFileAsync("dpkg-deb", ["-c", debPath]);
  return stdout;
}

export async function assertChromeSandboxSuidPreserved(
  debPath: string,
  options: AssertChromeSandboxOptions = {},
): Promise<void> {
  const runDpkgDeb = options.runDpkgDeb ?? defaultRunDpkgDeb;
  const output = await runDpkgDeb(debPath);
  const sandboxLine = output.split("\n").find((l) => l.includes("/chrome-sandbox"));
  if (!sandboxLine) {
    throw new Error(`assertChromeSandboxSuidPreserved: chrome-sandbox not found in ${debPath}`);
  }
  const parsed = parseChromeSandboxLine(sandboxLine);
  if (parsed == null) {
    throw new Error(`assertChromeSandboxSuidPreserved: could not parse chrome-sandbox line: ${sandboxLine}`);
  }
  if (parsed.mode !== "-rwsr-xr-x") {
    throw new Error(
      `assertChromeSandboxSuidPreserved: chrome-sandbox is missing the SUID bit (mode=${parsed.mode}, expected -rwsr-xr-x). ` +
        `electron-builder regression — block the build. Offending line: ${sandboxLine}`,
    );
  }
  if (parsed.owner !== "root/root") {
    throw new Error(
      `assertChromeSandboxSuidPreserved: chrome-sandbox owner is ${parsed.owner}, expected root/root. ` +
        `Offending line: ${sandboxLine}`,
    );
  }
}

export type DebBuilderConfig = {
  appId: string;
  artifactName: string;
  asar: false;
  buildDependenciesFromSource: false;
  compression: "maximum";
  directories: { app: string; output: string; buildResources: string };
  electronVersion: string;
  electronDist: string;
  executableName: string;
  extraMetadata: {
    main: "./main.cjs";
    name: "open-design-packaged-app";
    productName: string;
    version: string;
    installSource: "deb";
    odToolsPackRuntimeRoot?: string;
  };
  extraResources: Array<{ from: string; to: string }>;
  files: ["**/*", "!**/node_modules/.bin", "!**/node_modules/electron{,/**/*}"];
  icon: string;
  linux: {
    target: ["deb"];
    icon: string;
    category: "Development";
    synopsis: "Open Design";
    maintainer: string;
    description: string;
  };
  deb: {
    packageName: string;
    priority: "optional";
    section: "misc";
    depends: string[];
  };
  nodeGypRebuild: false;
  npmRebuild: false;
  productName: string;
};

export type BuildDebBuilderConfigInput = {
  config: Parameters<typeof buildSharedLinuxBuilderConfig>[0]["config"];
  paths: Parameters<typeof buildSharedLinuxBuilderConfig>[0]["paths"];
  packageName: string;
  packagedVersion: string;
  productDescription: string;
};

export function buildDebBuilderConfig(input: BuildDebBuilderConfigInput): DebBuilderConfig {
  const { config, paths, packageName, packagedVersion, productDescription } = input;
  const base = buildSharedLinuxBuilderConfig({
    config,
    paths,
    packagedVersion,
    artifactNameTemplate: "${name}_${version}_${arch}.${ext}",
  });
  const baseExtraMetadata = base.extraMetadata as DebBuilderConfig["extraMetadata"];
  return {
    ...(base as Omit<DebBuilderConfig, "linux" | "deb" | "extraMetadata">),
    extraMetadata: {
      ...baseExtraMetadata,
      installSource: "deb",
    },
    linux: {
      target: ["deb"],
      icon: base.icon as string,
      category: "Development",
      synopsis: "Open Design",
      maintainer: DEB_DEFAULTS.maintainer,
      description: productDescription,
    },
    deb: {
      packageName,
      priority: DEB_DEFAULTS.priority,
      section: DEB_DEFAULTS.section,
      depends: [...DEB_DEFAULTS.depends],
    },
  };
}
