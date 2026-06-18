import { describe, expect, it } from "vitest";

import { createSplashHtml, SPLASH_RESTART_SENTINEL } from "../../src/main/runtime.js";
import { resolveSplashStrings } from "../../src/main/splash-i18n.js";

const EN = resolveSplashStrings("en-US");

function decode(dataUrl: string): string {
  const comma = dataUrl.indexOf(",");
  return decodeURIComponent(dataUrl.slice(comma + 1));
}

describe("createSplashHtml", () => {
  it("returns a data:text/html URL", () => {
    expect(createSplashHtml(EN, "loading")).toMatch(/^data:text\/html;charset=utf-8,/);
  });

  it("loading state contains a spinner element and the starting string", () => {
    const html = decode(createSplashHtml(EN, "loading"));
    expect(html).toContain("od-splash-spinner");
    expect(html).toContain("Starting…");
  });

  it("error state contains the error title, body, and a restart control targeting the sentinel", () => {
    const html = decode(createSplashHtml(EN, "error"));
    expect(html).toContain("Open Design could not start");
    expect(html).toContain("Check whether another instance is already running.");
    expect(html).toContain("Restart");
    expect(html).toContain(SPLASH_RESTART_SENTINEL);
  });

  it("error state does NOT render a spinner", () => {
    const html = decode(createSplashHtml(EN, "error"));
    expect(html).not.toContain("od-splash-spinner");
  });

  it("escapes a string containing </script> and quotes so the document is not breakable", () => {
    const malicious = {
      ...EN,
      errorTitle: `</script><script>alert("x")</script>`,
    };
    const html = decode(createSplashHtml(malicious, "error"));
    expect(html).not.toContain("<script>alert(");
    expect(html).toContain("&lt;/script&gt;");
  });
});
