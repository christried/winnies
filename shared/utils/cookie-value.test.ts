import { describe, expect, it } from "vitest";
import { currentWinnieIdOf, decodeCookieValue } from "./cookie-value";

// What a cookie's raw text reads as. A cookie is whatever the browser sends: one nobody can read counts as absent
// and never fails the page (#402's review: a malformed selection cookie took every page down with a 500).

describe("decodeCookieValue", () => {
  it("reads a percent-encoded text", () => {
    expect(decodeCookieValue("dark")).toBe("dark");
    expect(decodeCookieValue("Kitty%20vs.%20the%20world")).toBe("Kitty vs. the world");
  });

  it("reads JSON values as Nuxt's own cookies are written", () => {
    expect(decodeCookieValue("true")).toBe(true);
    expect(decodeCookieValue("false")).toBe(false);
    expect(decodeCookieValue("%7B%22a%22%3A1%7D")).toEqual({ a: 1 });
  });

  it("keeps a text that only looks like a number", () => {
    expect(decodeCookieValue("007")).toBe("007");
    expect(decodeCookieValue("7")).toBe(7);
  });

  it("reads a malformed percent-encoding as absent instead of throwing", () => {
    expect(decodeCookieValue("%E0%A4%A")).toBeUndefined();
    expect(decodeCookieValue("%")).toBeUndefined();
  });

  it("reads the text undefined and an empty value as absent", () => {
    expect(decodeCookieValue("undefined")).toBeUndefined();
    expect(decodeCookieValue("")).toBeUndefined();
  });
});

describe("currentWinnieIdOf", () => {
  it("is the id the cookie holds", () => {
    expect(currentWinnieIdOf("00000000-0000-4000-8000-000000000001")).toBe("00000000-0000-4000-8000-000000000001");
  });

  it("is null for a cookie nobody can read, and for one that holds no text", () => {
    expect(currentWinnieIdOf("%E0%A4%A")).toBeNull();
    expect(currentWinnieIdOf("true")).toBeNull();
    expect(currentWinnieIdOf("null")).toBeNull();
    expect(currentWinnieIdOf("")).toBeNull();
  });
});
