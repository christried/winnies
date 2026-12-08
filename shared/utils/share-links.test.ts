import { describe, expect, it } from "vitest";
import { isShareCode, oldShareAddress, overlayPath, SHARE_CODE_ALPHABET, SHARE_CODE_LENGTH, shareCodeOf, shareLinks, sharePath } from "./share-links";

// A Share Link is a name and a code, and only the code counts (ADR 0009, #610).
describe("sharePath", () => {
  it("is the Winnie's name made readable, a hyphen and its code, under /s/", () => {
    expect(sharePath({ name: "Kitty vs the World", shareCode: "x7k2qp" })).toBe("/s/kitty-vs-the-world-x7k2qp");
  });

  it.each([
    ["spells ä, ö and ü as ae, oe and ue, in either case", "Äpfel Öl Übung für Bären", "aepfel-oel-uebung-fuer-baeren"],
    ["spells ß as ss", "Große Straße", "grosse-strasse"],
    ["takes the accents off other letters", "Crème brûlée à la Señor Ångstrom", "creme-brulee-a-la-senor-angstrom"],
    ["spells an umlaut typed as a letter and its dots", "Ba\u0308ren", "baeren"],
    ["keeps digits", "Level 99 run 2", "level-99-run-2"],
    ["turns anything else into one hyphen, and trims", "  --Any% / 100%!! (no_glitch)  ", "any-100-no-glitch"],
    ["drops what it cannot carry and keeps the rest", "🎮 ゲーム night", "night"],
  ])("%s", (_rule, name, part) => {
    expect(sharePath({ name, shareCode: "x7k2qp" })).toBe(`/s/${part}-x7k2qp`);
  });

  it.each([
    ["emoji only", "🎮🏆🎉"],
    ["Japanese only", "ゲームの夜"],
    ["punctuation only", "?!?"],
  ])("a name of %s gives the code alone", (_kind, name) => {
    expect(sharePath({ name, shareCode: "x7k2qp" })).toBe("/s/x7k2qp");
  });
});

// The Share menu, the Complete area, Run it again's toast and the Shared View hand out the same two (#396, #424).
describe("shareLinks", () => {
  it("builds the Shared View from the origin, the name and the code, and the Overlay under it", () => {
    expect(shareLinks("https://winnies.example", { name: "Kitty vs the World", shareCode: "x7k2qp" })).toEqual({
      view: "https://winnies.example/s/kitty-vs-the-world-x7k2qp",
      overlay: "https://winnies.example/s/kitty-vs-the-world-x7k2qp/overlay",
    });
  });
});

describe("shareCodeOf", () => {
  it("reads the code after the name", () => {
    expect(shareCodeOf("kitty-vs-the-world-x7k2qp")).toBe("x7k2qp");
  });

  it("reads a segment of the code alone", () => {
    expect(shareCodeOf("x7k2qp")).toBe("x7k2qp");
  });

  it("reads the code whatever the name part says: an older name, or anyone's own words", () => {
    expect(shareCodeOf("an-older-name-x7k2qp")).toBe("x7k2qp");
    expect(shareCodeOf("-x7k2qp")).toBe("x7k2qp");
    expect(shareCodeOf("Not%20A%20Name-x7k2qp")).toBe("x7k2qp");
  });

  it.each([
    ["nothing", ""],
    ["a code that is too short", "kitty-x7k2q"],
    ["six characters that follow no hyphen", "kittyx7k2qp"],
    ["a look-alike the alphabet leaves out: 0", "kitty-x7k20p"],
    ["a look-alike the alphabet leaves out: o", "kitty-x7k2op"],
    ["a look-alike the alphabet leaves out: 1", "kitty-x7k21p"],
    ["a look-alike the alphabet leaves out: l", "kitty-x7k2lp"],
    ["a look-alike the alphabet leaves out: i", "kitty-x7k2ip"],
    ["a code in upper case", "kitty-X7K2QP"],
    ["an old Share Link's UUID", "4b1d7e52-9c3a-4f6e-8a21-d05c7b9e3f14"],
  ])("reads no code out of %s", (_what, segment) => {
    expect(shareCodeOf(segment)).toBeNull();
  });

  it("reads back the code of every address the builder makes", () => {
    for (const name of [
      "Kitty vs the World",
      "ゲームの夜",
      "abc def",
      "x",
    ]) {
      const segment = sharePath({ name, shareCode: "abc234" }).slice("/s/".length);
      expect(shareCodeOf(segment)).toBe("abc234");
    }
  });
});

describe("overlayPath", () => {
  it("is the Shared View's path and /overlay", () => {
    expect(overlayPath({ name: "Kitty vs the World", shareCode: "x7k2qp" })).toBe("/s/kitty-vs-the-world-x7k2qp/overlay");
    expect(overlayPath({ name: "🎮", shareCode: "x7k2qp" })).toBe("/s/x7k2qp/overlay");
  });
});

// Every address handed out before 1.5.0 keeps working (ADR 0009).
describe("oldShareAddress", () => {
  const UUID = "4b1d7e52-9c3a-4f6e-8a21-d05c7b9e3f14";

  it("reads an old Shared View address", () => {
    expect(oldShareAddress(`/shared/${UUID}`)).toEqual({ shareSlug: UUID, overlay: false });
  });

  it("reads an old Overlay address", () => {
    expect(oldShareAddress(`/shared/${UUID}/overlay`)).toEqual({ shareSlug: UUID, overlay: true });
  });

  it("reads one with a trailing slash or in upper case", () => {
    expect(oldShareAddress(`/shared/${UUID}/`)).toEqual({ shareSlug: UUID, overlay: false });
    expect(oldShareAddress(`/shared/${UUID.toUpperCase()}/overlay/`)).toEqual({ shareSlug: UUID, overlay: true });
  });

  it.each([
    ["a new address", "/s/kitty-vs-the-world-x7k2qp"],
    ["no UUID", "/shared/kitty"],
    ["a path under an old address that no surface has", `/shared/${UUID}/settings`],
    ["a UUID elsewhere", `/api/winnies/${UUID}`],
    ["the Landing", "/"],
  ])("reads nothing out of %s", (_what, pathname) => {
    expect(oldShareAddress(pathname)).toBeNull();
  });
});

describe("isShareCode", () => {
  it("takes six characters of the alphabet: 31 lower-case letters and digits, without 0, o, 1, l and i", () => {
    expect(SHARE_CODE_ALPHABET).toHaveLength(31);
    expect(SHARE_CODE_LENGTH).toBe(6);
    for (const character of SHARE_CODE_ALPHABET)
      expect(isShareCode(character.repeat(SHARE_CODE_LENGTH))).toBe(true);
  });

  it.each(["0", "o", "1", "l", "i", "A", "-", "ä"])("refuses a code with %j in it", (character) => {
    expect(isShareCode(`x7k2q${character}`)).toBe(false);
  });

  it.each(["", "x7k2q", "x7k2qpa", "kitty-x7k2qp"])("refuses %j, which is not six characters", (text) => {
    expect(isShareCode(text)).toBe(false);
  });
});
