import type { Language } from "../constants";
import type { CountedGenre } from "./genres";
import { describe, expect, it } from "vitest";
import { genreBands, genreKeyOf, genreListFingerprint, inGenreOrder } from "./genres";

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

describe("the Genres' bands (spec #849, #858)", () => {
  /**
   * A Genre the Surprise can draw from, with its Games' count.
   * @param key its key, and its English and German name unless given
   * @param count how many Games the Surprise can draw from it
   * @param name its names, where they differ from the key
   * @returns the Genre
   */
  function counted(key: string, count: number, name: Record<Language, string> = { en: key, de: key }): CountedGenre {
    return { key, name, count };
  }

  /**
   * The bands as keys.
   * @param genres the Genres with their counts
   * @param language the page's language
   * @returns each band's size and its Genres' keys, in order
   */
  function bandsOf(genres: CountedGenre[], language: Language = "en") {
    return genreBands(genres, language).map(band => [
      band.size,
      band.genres.map(genre => genre.key),
    ]);
  }

  it("puts a third each into large, normal and small, by rank", () => {
    expect(bandsOf([
      counted("f", 1),
      counted("a", 6),
      counted("d", 3),
      counted("b", 5),
      counted("e", 2),
      counted("c", 4),
    ])).toEqual([
      [
        "large",
        ["a", "b"],
      ],
      [
        "normal",
        ["c", "d"],
      ],
      [
        "small",
        ["e", "f"],
      ],
    ]);
  });

  it("gives a tie at a border the larger band", () => {
    expect(bandsOf([
      counted("a", 5),
      counted("b", 4),
      counted("c", 4),
      counted("d", 3),
      counted("e", 2),
      counted("f", 1),
    ])).toEqual([
      [
        "large",
        ["a", "b", "c"],
      ],
      [
        "normal",
        ["d"],
      ],
      [
        "small",
        ["e", "f"],
      ],
    ]);
    expect(bandsOf([
      counted("a", 6),
      counted("b", 5),
      counted("c", 4),
      counted("d", 2),
      counted("e", 2),
      counted("f", 1),
    ])).toEqual([
      [
        "large",
        ["a", "b"],
      ],
      [
        "normal",
        ["c", "d", "e"],
      ],
      [
        "small",
        ["f"],
      ],
    ]);
  });

  it("leaves a band out that a tie emptied", () => {
    expect(bandsOf([
      counted("a", 3),
      counted("b", 3),
      counted("c", 3),
      counted("d", 1),
    ])).toEqual([
      [
        "large",
        ["a", "b", "c"],
      ],
      [
        "small",
        ["d"],
      ],
    ]);
  });

  it("makes fewer than three Genres all normal", () => {
    expect(bandsOf([
      counted("a", 1),
      counted("b", 9),
    ])).toEqual([
      [
        "normal",
        ["b", "a"],
      ],
    ]);
    expect(bandsOf([
      counted("a", 1),
    ])).toEqual([
      [
        "normal",
        ["a"],
      ],
    ]);
    expect(bandsOf([])).toEqual([]);
  });

  it("orders a band by count, then by name in the page's language", () => {
    const genres = [
      counted("action", 2, { en: "Action", de: "Action" }),
      counted("adventure", 2, { en: "Adventure", de: "Abenteuer" }),
      counted("survival", 2, { en: "Survival", de: "Überleben" }),
      counted("sports", 2, { en: "Sports", de: "Sport" }),
      counted("rpg", 3, { en: "RPG", de: "Rollenspiel" }),
    ];
    expect(bandsOf(genres, "en")).toEqual([
      [
        "large",
        [
          "rpg",
          "action",
          "adventure",
          "sports",
          "survival",
        ],
      ],
    ]);
    expect(bandsOf(genres, "de")).toEqual([
      [
        "large",
        [
          "rpg",
          "adventure",
          "action",
          "sports",
          "survival",
        ],
      ],
    ]);
  });
});
