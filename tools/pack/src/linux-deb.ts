import { execFile } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

import type { ToolPackConfig } from "./config.js";
import {
  buildSharedLinuxBuilderConfig,
  buildWorkspaceArtifacts,
  collectWorkspaceTarballs,
  copyResourceTree,
  findBuiltArtifact,
  readPackagedVersion,
  resolveLinuxPaths,
  writeAssembledApp,
} from "./linux/shared.js";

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
  // electron-builder calls Debian's "Section" field `packageCategory` in its config.
  // The final .deb still exposes this as `Section:` in dpkg-deb -I output.
  packageCategory: "misc",
  priority: "optional",
  maintainer: "Open Design Contributors <hello@open-design.io>",
} as const;

// electron-builder ships chrome-sandbox WITHOUT SUID inside data.tar.gz and sets
// the bit conditionally at install time via an auto-generated postinst that tests
// whether user namespaces are usable (`unshare --user true`). On AppArmor-restricted
// distros (Ubuntu/Pop! 24.04+) the test fails and postinst runs `chmod 4755`; on
// distros with unrestricted userns it runs `chmod 0755` (sandbox uses userns
// instead of SUID). Our build-time gate asserts the postinst contains the chmod
// line — if electron-builder ever drops it, we fail the build before shipping a
// .deb that can leave chrome-sandbox without proper permissions.
export type AssertChromeSandboxOptions = {
  readPostinst?: (debPath: string) => Promise<string>;
};

async function defaultReadPostinst(debPath: string): Promise<string> {
  const { mkdtemp, readFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "od-deb-postinst-"));
  try {
    await execFileAsync("dpkg-deb", ["--control", debPath, dir]);
    return await readFile(join(dir, "postinst"), "utf8");
  } finally {
    await rm(dir, { force: true, recursive: true });
  }
}

const CHROME_SANDBOX_POSTINST_RE = /chmod\s+4755\s+['"]?[^'"]*chrome-sandbox['"]?/;

export function postinstHandlesChromeSandbox(postinst: string): boolean {
  return CHROME_SANDBOX_POSTINST_RE.test(postinst);
}

export async function assertChromeSandboxHandledByPostinst(
  debPath: string,
  options: AssertChromeSandboxOptions = {},
): Promise<void> {
  const readPostinst = options.readPostinst ?? defaultReadPostinst;
  let postinst: string;
  try {
    postinst = await readPostinst(debPath);
  } catch (err) {
    throw new Error(
      `assertChromeSandboxHandledByPostinst: failed to read postinst from ${debPath}: ${(err as Error).message}`,
    );
  }
  if (!postinstHandlesChromeSandbox(postinst)) {
    throw new Error(
      `assertChromeSandboxHandledByPostinst: postinst does not contain a 'chmod 4755 .* chrome-sandbox' line. ` +
        `electron-builder may have changed how it handles the sandbox helper — block the build. Postinst follows:\n${postinst}`,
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
    packageCategory: "misc";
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
      packageCategory: DEB_DEFAULTS.packageCategory,
      depends: [...DEB_DEFAULTS.depends],
    },
  };
}

export type LinuxDebPackResult = {
  appImagePath: null;
  debPath: string | null;
  outputRoot: string;
  packageName: string;
  channel: "stable";
  to: "deb";
  containerized: false;
};

async function readPackagedDescription(workspaceRoot: string): Promise<string> {
  const pkgJsonPath = join(workspaceRoot, "apps", "packaged", "package.json");
  const pkg = JSON.parse(await readFile(pkgJsonPath, "utf8")) as { description?: unknown };
  return typeof pkg.description === "string" && pkg.description.length > 0
    ? pkg.description
    : "Open Design";
}

async function runElectronBuilderDeb(
  config: ToolPackConfig,
  configPath: string,
  appRoot: string,
  outputRoot: string,
): Promise<void> {
  await rm(outputRoot, { force: true, recursive: true });
  try {
    await execFileAsync(
      process.execPath,
      [
        config.electronBuilderCliPath,
        "--linux",
        "--config",
        configPath,
        "--projectDir",
        appRoot,
        "--publish",
        "never",
      ],
      { cwd: config.workspaceRoot, env: process.env, maxBuffer: 50 * 1024 * 1024 },
    );
  } catch (err) {
    const e = err as NodeJS.ErrnoException & { stderr?: string; stdout?: string };
    throw new Error(
      `electron-builder deb invocation failed (exit ${e.code ?? "?"}). ` +
        `stderr:\n${e.stderr ?? ""}\nstdout:\n${e.stdout ?? ""}`,
    );
  }
}

export async function packLinuxDeb(config: ToolPackConfig): Promise<LinuxDebPackResult> {
  const paths = resolveLinuxPaths(config);

  await buildWorkspaceArtifacts(config);
  const packed = await collectWorkspaceTarballs(config, paths);
  await copyResourceTree(config, paths);
  await writeAssembledApp(config, paths, packed);

  const packageName = resolveDebPackageName("stable");
  const packagedVersion = await readPackagedVersion(config);
  const productDescription = await readPackagedDescription(config.workspaceRoot);

  const builderConfig = buildDebBuilderConfig({
    config,
    paths,
    packageName,
    packagedVersion,
    productDescription,
  });

  await mkdir(dirname(paths.appBuilderConfigPath), { recursive: true });
  await writeFile(
    paths.appBuilderConfigPath,
    `${JSON.stringify(builderConfig, null, 2)}\n`,
    "utf8",
  );

  await runElectronBuilderDeb(
    config,
    paths.appBuilderConfigPath,
    paths.assembledAppRoot,
    paths.appBuilderOutputRoot,
  );

  const debPath = await findBuiltArtifact(paths, "deb");
  if (debPath == null) {
    throw new Error(
      `packLinuxDeb: electron-builder completed but no .deb was found in ${paths.appBuilderOutputRoot}.`,
    );
  }

  // Non-skippable automated gate. Throws if electron-builder's auto-generated
  // postinst no longer chmod-4755's chrome-sandbox at install time.
  await assertChromeSandboxHandledByPostinst(debPath);

  return {
    appImagePath: null,
    debPath,
    outputRoot: paths.appBuilderOutputRoot,
    packageName,
    channel: "stable",
    to: "deb",
    containerized: false,
  };
}
