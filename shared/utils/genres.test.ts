import { describe, expect, it } from "vitest";
import { genreKeyOf, genreListFingerprint, inGenreOrder } from "./genres";

// Winnies' own list of Genres (GLOSSARY.md, spec #655, #711): the order of a Game's Genres, and the fingerprint a Game
// marked "fits no Genre" was judged against. The list itself is the database's (ADR 0014, #835): the API tests read it.

describe("the list's order", () => {
  it("puts Genre keys in the list's order and leaves out keys it does not have", () => {
    expect(inGenreOrder(["action", "rpg", "party"], ["party", "nope", "action", "rpg"])).toEqual(["action", "rpg", "party"]);
  });

  it("takes each key once", () => {
    expect(inGenreOrder(["action", "rpg"], ["rpg", "rpg"])).toEqual(["rpg"]);
  });
});

describe("the fingerprint of the list of Genres", () => {
  it("is the same for the same keys in any order", () => {
    expect(genreListFingerprint(["action", "puzzle"])).toBe(genreListFingerprint(["puzzle", "action"]));
  });

  it("changes when the list grows", () => {
    expect(genreListFingerprint(["action", "puzzle", "deckbuilder"])).not.toBe(genreListFingerprint(["action", "puzzle"]));
  });

  it("is a short text, the code's list's as before the Genres moved into the database", () => {
    const codesList = [
      "action",
      "adventure",
      "platformer",
      "metroidvania",
      "shooter",
      "fighting",
      "racing",
      "sports",
      "puzzle",
      "strategy",
      "rpg",
      "roguelike",
      "soulslike",
      "horror",
      "survival",
      "simulation",
      "sandbox",
      "rhythm",
      "party",
    ];
    expect(genreListFingerprint(codesList)).toBe("5641b731");
  });
});

describe("a new Genre's key (#836)", () => {
  it("is its English name in lower-case words joined by hyphens", () => {
    expect(genreKeyOf("Visual Novel")).toBe("visual-novel");
    expect(genreKeyOf("  Bullet   Hell ")).toBe("bullet-hell");
    expect(genreKeyOf("Deckbuilder")).toBe("deckbuilder");
  });

  it("drops accents and every sign that is no letter or digit", () => {
    expect(genreKeyOf("Jump ’n’ Run")).toBe("jump-n-run");
    expect(genreKeyOf("Rétro 3D-Shooter!")).toBe("retro-3d-shooter");
  });

  it("is empty for a name without a letter or a digit", () => {
    expect(genreKeyOf("?! –")).toBe("");
  });
});
