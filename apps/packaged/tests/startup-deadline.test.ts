import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({
  app: {},
  dialog: {},
  // index.ts transitively imports protocol.ts, which calls
  // protocol.registerSchemesAsPrivileged() at module top-level. Stub it so the
  // import does not throw before the const under test can be read.
  protocol: { registerSchemesAsPrivileged: vi.fn() },
}));

import { PACKAGED_STARTUP_DEADLINE_MS } from "../src/index.js";

describe("packaged startup deadline", () => {
  it("passes a 30s startup deadline so a stuck launch surfaces an error splash", () => {
    expect(PACKAGED_STARTUP_DEADLINE_MS).toBe(30000);
  });
});
