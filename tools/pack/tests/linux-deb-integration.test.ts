import { describe, expect, it } from "vitest";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { findBuiltArtifact } from "../src/linux/shared.js";

describe("findBuiltArtifact (integration: filesystem)", () => {
  it("returns null when the directory does not exist", async () => {
    expect(await findBuiltArtifact({ appBuilderOutputRoot: "/nonexistent/path" }, "deb")).toBeNull();
  });

  it("returns null when no .deb is present", async () => {
    const dir = await mkdtemp(join(tmpdir(), "od-find-"));
    try {
      await writeFile(join(dir, "latest-linux.yml"), "");
      expect(await findBuiltArtifact({ appBuilderOutputRoot: dir }, "deb")).toBeNull();
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });

  it("returns the full path when a .deb is present", async () => {
    const dir = await mkdtemp(join(tmpdir(), "od-find-"));
    try {
      const debPath = join(dir, "open-design_0.8.0_amd64.deb");
      await writeFile(debPath, "");
      expect(await findBuiltArtifact({ appBuilderOutputRoot: dir }, "deb")).toBe(debPath);
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });

  it("locates AppImage by extension as well (regression net for the parametrization)", async () => {
    const dir = await mkdtemp(join(tmpdir(), "od-find-"));
    try {
      const aiPath = join(dir, "Open Design-default.AppImage");
      await writeFile(aiPath, "");
      expect(await findBuiltArtifact({ appBuilderOutputRoot: dir }, "AppImage")).toBe(aiPath);
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });
});
