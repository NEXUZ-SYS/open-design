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
