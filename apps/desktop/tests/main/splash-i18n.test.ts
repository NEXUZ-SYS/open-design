import { describe, expect, it } from "vitest";

import { resolveSplashLang, resolveSplashStrings } from "../../src/main/splash-i18n.js";

describe("resolveSplashLang", () => {
  it("maps pt-BR to pt", () => expect(resolveSplashLang("pt-BR")).toBe("pt"));
  it("maps en-US to en", () => expect(resolveSplashLang("en-US")).toBe("en"));
  it("maps es-ES to es", () => expect(resolveSplashLang("es-ES")).toBe("es"));
  it("falls back to en for an unmapped locale", () => expect(resolveSplashLang("fr")).toBe("en"));
  it("falls back to en for undefined", () => expect(resolveSplashLang(undefined)).toBe("en"));
  it("matches a bare 'pt' prefix", () => expect(resolveSplashLang("pt")).toBe("pt"));
});

describe("resolveSplashStrings", () => {
  it("returns the full key set for pt", () => {
    const s = resolveSplashStrings("pt-BR");
    expect(Object.keys(s).sort()).toEqual(
      ["errorBody", "errorTitle", "preparing", "restart", "starting"],
    );
    expect(s.starting).toBe("Iniciando…");
    expect(s.restart).toBe("Reiniciar");
  });

  it("returns English strings for en", () => {
    expect(resolveSplashStrings("en-US").starting).toBe("Starting…");
  });

  it("returns Spanish strings for es", () => {
    expect(resolveSplashStrings("es-ES").starting).toBe("Iniciando…");
  });

  it("falls back to English strings for an unmapped locale", () => {
    expect(resolveSplashStrings("ja").starting).toBe("Starting…");
  });
});
