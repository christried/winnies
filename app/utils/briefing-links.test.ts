import { describe, expect, it } from "vitest";
import { briefingParts } from "./briefing-links";

// A Briefing's text split into plain parts and links (#740): a web address (http or https) is a link, everything else
// is text as typed.
describe("briefingParts", () => {
  it("is one plain part for a Briefing with no address", () => {
    expect(briefingParts("Download everything first.\nPlay the tutorial.")).toEqual([
      { kind: "text", text: "Download everything first.\nPlay the tutorial." },
    ]);
  });

  it("links an address at the start", () => {
    expect(briefingParts("https://store.steampowered.com is where you get it")).toEqual([
      { kind: "link", text: "https://store.steampowered.com", href: "https://store.steampowered.com" },
      { kind: "text", text: " is where you get it" },
    ]);
  });

  it("links an address at the end", () => {
    expect(briefingParts("Create an account at https://example.com/sign-up")).toEqual([
      { kind: "text", text: "Create an account at " },
      { kind: "link", text: "https://example.com/sign-up", href: "https://example.com/sign-up" },
    ]);
  });

  it("links an address in the middle, with its path, query and anchor", () => {
    expect(briefingParts("Read http://example.com/a/b?c=1&d=2#e before you start")).toEqual([
      { kind: "text", text: "Read " },
      { kind: "link", text: "http://example.com/a/b?c=1&d=2#e", href: "http://example.com/a/b?c=1&d=2#e" },
      { kind: "text", text: " before you start" },
    ]);
  });

  it("links several addresses, also on their own lines", () => {
    expect(briefingParts("Game: https://a.example\nMods: https://b.example/mods")).toEqual([
      { kind: "text", text: "Game: " },
      { kind: "link", text: "https://a.example", href: "https://a.example" },
      { kind: "text", text: "\nMods: " },
      { kind: "link", text: "https://b.example/mods", href: "https://b.example/mods" },
    ]);
  });

  it("leaves punctuation after an address out of the link", () => {
    expect(briefingParts("Sign up at https://example.com. Then https://example.org/x, https://example.net!")).toEqual([
      { kind: "text", text: "Sign up at " },
      { kind: "link", text: "https://example.com", href: "https://example.com" },
      { kind: "text", text: ". Then " },
      { kind: "link", text: "https://example.org/x", href: "https://example.org/x" },
      { kind: "text", text: ", " },
      { kind: "link", text: "https://example.net", href: "https://example.net" },
      { kind: "text", text: "!" },
    ]);
  });

  it("leaves a closing bracket or quote round an address out of the link, and keeps a bracket the address holds", () => {
    expect(briefingParts("(see https://example.com/guide) and „https://example.de“ and https://en.wikipedia.org/wiki/Celeste_(video_game)")).toEqual([
      { kind: "text", text: "(see " },
      { kind: "link", text: "https://example.com/guide", href: "https://example.com/guide" },
      { kind: "text", text: ") and „" },
      { kind: "link", text: "https://example.de", href: "https://example.de" },
      { kind: "text", text: "“ and " },
      {
        kind: "link",
        text: "https://en.wikipedia.org/wiki/Celeste_(video_game)",
        href: "https://en.wikipedia.org/wiki/Celeste_(video_game)",
      },
    ]);
  });

  it("links an address written in capitals", () => {
    expect(briefingParts("HTTPS://EXAMPLE.COM")).toEqual([
      { kind: "link", text: "HTTPS://EXAMPLE.COM", href: "HTTPS://EXAMPLE.COM" },
    ]);
  });

  it("keeps text that only looks like markup as typed, linking only the address in it", () => {
    expect(briefingParts("**bold** <b>x</b> [the store](https://example.com) <a href=\"https://evil.example\">y</a>")).toEqual([
      { kind: "text", text: "**bold** <b>x</b> [the store](" },
      { kind: "link", text: "https://example.com", href: "https://example.com" },
      { kind: "text", text: ") <a href=\"" },
      { kind: "link", text: "https://evil.example", href: "https://evil.example" },
      { kind: "text", text: "\">y</a>" },
    ]);
  });

  it("links no other scheme and no bare scheme", () => {
    const text = "javascript:alert(1) ftp://example.com www.example.com mailto:a@b.c https:// http://";
    expect(briefingParts(text)).toEqual([
      { kind: "text", text },
    ]);
  });

  it("is nothing for an empty Briefing", () => {
    expect(briefingParts("")).toEqual([]);
  });
});
