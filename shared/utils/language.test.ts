import { describe, expect, it } from "vitest";
import { parseLanguageCookie, resolveLanguage } from "./language";

describe("parseLanguageCookie", () => {
  it("reads English and German", () => {
    expect(parseLanguageCookie("en")).toBe("en");
    expect(parseLanguageCookie("de")).toBe("de");
  });

  it("anything else counts as absent", () => {
    for (const raw of [
      undefined,
      null,
      "",
      "fr",
      "DE",
      "de-DE",
      true,
      1,
      {},
    ])
      expect(parseLanguageCookie(raw)).toBeUndefined();
  });
});

describe("resolveLanguage", () => {
  it("a chosen language holds", () => {
    expect(resolveLanguage("en")).toBe("en");
    expect(resolveLanguage("de")).toBe("de");
  });

  // ADR 0010: the browser's languages are not an input, so a German-first browser that never chose gets English.
  it("nobody chose is English, whatever the browser lists", () => {
    expect(resolveLanguage(null)).toBe("en");
  });
});
