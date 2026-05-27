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
