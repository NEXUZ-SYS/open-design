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
