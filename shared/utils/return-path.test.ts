import { describe, expect, it } from "vitest";
import { RETURN_TO_QUERY, returnPath, signInFirst } from "./return-path";

// Where a sign-in may land (#492): the one guard of a sign-in's return path and of the dev sign-in's `to`.
// Each row is an address someone could put there; the answer is where the browser ends up.

describe("the return path of a sign-in", () => {
  it.each([
    "/",
    "/winnies",
    "/winnies/abc?x=1#top",
    "/a/b/c",
    "/s/kitty-vs-the-world-x7k2qp",
    "/s/kitty-vs-the-world-x7k2qp?play=1",
    "/shared/3f0c5a7e-9c1d-4a57-8f43-0d2b8a6f1e11?play=1",
    "/a//b",
    "/caf%C3%A9?q=a%2Bb",
    "/?next=https://example.com/",
  ])("keeps the path %j", (path) => {
    expect(returnPath(path)).toBe(path);
  });

  it.each([
    ["an absolute URL", "https://evil.com"],
    ["an absolute URL with a path", "https://evil.com/shared/abc"],
    ["an absolute URL to this app's own name", "https://winnies.app/"],
    ["a scheme without slashes", "javascript:alert(1)"],
    ["a data URL", "data:text/html,hi"],
    ["a scheme after a slash-less start", "mailto:someone@example.com"],
    ["a protocol-relative URL", "//evil.com"],
    ["a protocol-relative URL with a path", "//evil.com/shared/abc"],
    ["three slashes", "///evil.com"],
    ["a backslash after the slash", "/\\evil.com"],
    ["two backslashes", "\\\\evil.com"],
    ["a backslash then a slash", "\\/evil.com"],
    ["a backslash anywhere", "/a\\b"],
    ["a backslash in the query", "/a?b=\\c"],
    ["an encoded slash after the slash", "/%2Fevil.com"],
    ["encoded slashes after the slash", "/%2F%2Fevil.com"],
    ["a lower-case encoded slash", "/%2fevil.com"],
    ["an encoded backslash after the slash", "/%5Cevil.com"],
    ["a lower-case encoded backslash", "/%5cevil.com"],
    ["an encoded backslash anywhere", "/a%5Cb"],
    ["a wholly encoded protocol-relative URL", "%2F%2Fevil.com"],
    ["a twice-encoded slash", "/%252Fevil.com"],
    ["a twice-encoded backslash", "/%255Cevil.com"],
    ["a slash encoded many times over", "/%25252525252Fevil.com"],
    ["a tab the browser strips", "/\t/evil.com"],
    ["an encoded tab", "/%09/evil.com"],
    ["an encoded newline", "/%0A/evil.com"],
    ["an encoded carriage return and newline", "/a%0D%0ASet-Cookie:x=1"],
    ["an encoded NUL", "/a%00b"],
    ["a tab anywhere", "/a\tb"],
    ["a space anywhere", "/a b"],
    ["an encoded space", "/a%20b"],
    ["a leading space", " /a"],
    ["a trailing space", "/a "],
    ["a leading tab before a URL", "\thttps://evil.com"],
    ["a newline", "/a\nb"],
    ["a carriage return", "/a\rb"],
    ["a NUL", "/a\u0000b"],
    ["another control character", "/a\u007Fb"],
    ["a no-break space", "/a\u00A0b"],
    ["a line separator", "/a\u2028b"],
    ["a zero-width space", "/\u200B/evil.com"],
    ["a right-to-left override", "/a\u202Eb"],
    ["a byte order mark", "\uFEFF/a"],
    ["an encoding that cannot be decoded", "/a%zz"],
    ["a lone percent sign", "/100%"],
    ["a path without its leading slash", "winnies"],
    ["a dot-relative path", "./winnies"],
    ["a user and a host", "/@evil.com/../..//evil.com\\"],
    ["an empty string", ""],
    ["only whitespace", "   "],
    ["nothing", undefined],
    ["null", null],
    [
      "a repeated parameter",
      ["/a", "/b"],
    ],
    ["a number", 42],
    [
      "an object",
      {
        toString: () => "/a",
      },
    ],
  ])("falls back to / for %s", (_what, path) => {
    expect(returnPath(path)).toBe("/");
  });
});

describe("the Landing a visitor is sent to, to sign in first (spec #477 story 13)", () => {
  it("names the page to come back to in its query, which reads back as the page", () => {
    const address = new URL(signInFirst("/overlay"), "https://origin.invalid");
    expect(address.pathname).toBe("/");
    expect(address.searchParams.get(RETURN_TO_QUERY)).toBe("/overlay");
    expect(returnPath(address.searchParams.get(RETURN_TO_QUERY))).toBe("/overlay");
  });

  it("comes back to / for a path the guard refuses", () => {
    expect(new URL(signInFirst("//evil.com"), "https://origin.invalid").searchParams.get(RETURN_TO_QUERY)).toBe("/");
  });
});
