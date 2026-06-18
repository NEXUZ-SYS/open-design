import { describe, expect, it } from "vitest";

import { shouldShowErrorSplash, MAX_LOAD_FAILURES } from "../../src/main/runtime.js";

describe("shouldShowErrorSplash", () => {
  it("never shows error when startupDeadlineMs is undefined (dev preserved)", () => {
    expect(
      shouldShowErrorSplash({ startupDeadlineMs: undefined, elapsedMs: 999999, loadFailureCount: 99, loaded: false }),
    ).toBe(false);
  });

  it("shows error once elapsed exceeds the deadline and the app has not loaded", () => {
    expect(
      shouldShowErrorSplash({ startupDeadlineMs: 30000, elapsedMs: 30001, loadFailureCount: 0, loaded: false }),
    ).toBe(true);
  });

  it("does NOT show error before the deadline", () => {
    expect(
      shouldShowErrorSplash({ startupDeadlineMs: 30000, elapsedMs: 29999, loadFailureCount: 0, loaded: false }),
    ).toBe(false);
  });

  it("shows error when load failures reach MAX_LOAD_FAILURES within the deadline", () => {
    expect(
      shouldShowErrorSplash({ startupDeadlineMs: 30000, elapsedMs: 5000, loadFailureCount: MAX_LOAD_FAILURES, loaded: false }),
    ).toBe(true);
  });

  it("never shows error once the app has loaded, even past the deadline", () => {
    expect(
      shouldShowErrorSplash({ startupDeadlineMs: 30000, elapsedMs: 30001, loadFailureCount: 99, loaded: true }),
    ).toBe(false);
  });

  it("pins MAX_LOAD_FAILURES to 5", () => {
    expect(MAX_LOAD_FAILURES).toBe(5);
  });
});
