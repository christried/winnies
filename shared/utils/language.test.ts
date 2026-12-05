import { describe, expect, it } from "vitest";
import { languageOfRequest, parseLanguageCookie, resolveLanguage } from "./language";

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

describe("languageOfRequest", () => {
  it("is German when German is listed first", () => {
    expect(languageOfRequest("de")).toBe("de");
    expect(languageOfRequest("de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7")).toBe("de");
    expect(languageOfRequest("de-AT, en;q=0.5")).toBe("de");
    expect(languageOfRequest(" DE-ch ;q=1")).toBe("de");
  });

  it("is English when another language is listed first, German after it or not", () => {
    expect(languageOfRequest("en-US,en;q=0.9,de;q=0.8")).toBe("en");
    expect(languageOfRequest("fr-FR,de;q=0.9")).toBe("en");
    expect(languageOfRequest("en;q=0.1,de;q=0.9")).toBe("en");
    expect(languageOfRequest("*")).toBe("en");
    // A language whose tag only starts like German's
    expect(languageOfRequest("del,de")).toBe("en");
  });

  it("is English without a header", () => {
    expect(languageOfRequest(undefined)).toBe("en");
    expect(languageOfRequest(null)).toBe("en");
    expect(languageOfRequest("")).toBe("en");
  });
});

describe("resolveLanguage", () => {
  it("a chosen language holds, whatever the request lists", () => {
    expect(resolveLanguage("en", "de-DE,de")).toBe("en");
    expect(resolveLanguage("de", "en-US")).toBe("de");
  });

  it("not chosen follows the request", () => {
    expect(resolveLanguage(null, "de-DE,de")).toBe("de");
    expect(resolveLanguage(null, "en-US,de")).toBe("en");
    expect(resolveLanguage(null, undefined)).toBe("en");
  });
});
