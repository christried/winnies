import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { GENRE_DESCRIPTIONS, genreListFingerprint, GENRES, inGenreOrder } from "./genres";

// Winnies' own list of Genres (GLOSSARY.md, spec #655, #711): the keys, their names in both languages, a line for
// Claude each, and the fingerprint a Game marked "fits no Genre" was judged against.

describe("the list of Genres", () => {
  it("is the list the product owner confirmed, in its order", () => {
    expect(GENRES).toEqual([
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
    ]);
  });

  it("names each Genre in English and German", () => {
    const en = translatorFor("en");
    const de = translatorFor("de");
    expect(GENRES.map(genre => en(`common.genres.${genre}`))).toEqual([
      "Action",
      "Adventure",
      "Platformer",
      "Metroidvania",
      "Shooter",
      "Fighting",
      "Racing",
      "Sports",
      "Puzzle",
      "Strategy",
      "RPG",
      "Roguelike",
      "Soulslike",
      "Horror",
      "Survival",
      "Simulation",
      "Sandbox",
      "Rhythm",
      "Party",
    ]);
    expect(GENRES.map(genre => de(`common.genres.${genre}`))).toEqual([
      "Action",
      "Abenteuer",
      "Jump ’n’ Run",
      "Metroidvania",
      "Shooter",
      "Kampfspiel",
      "Rennspiel",
      "Sport",
      "Puzzle",
      "Strategie",
      "Rollenspiel",
      "Roguelike",
      "Soulslike",
      "Horror",
      "Survival",
      "Simulation",
      "Sandbox",
      "Rhythmus",
      "Party",
    ]);
  });

  it("describes each Genre in one line", () => {
    for (const genre of GENRES) {
      const line = GENRE_DESCRIPTIONS[genre];
      expect(line.trim().length, genre).toBeGreaterThan(10);
      expect(line, genre).not.toMatch(/\n/);
    }
  });

  it("puts Genres in the list's order and leaves out keys it does not have", () => {
    expect(inGenreOrder(["party", "nope", "action", "rpg"])).toEqual(["action", "rpg", "party"]);
  });
});

describe("the fingerprint of the list of Genres", () => {
  it("is the same for the same keys in any order", () => {
    expect(genreListFingerprint(["action", "puzzle"])).toBe(genreListFingerprint(["puzzle", "action"]));
  });

  it("changes when the list grows", () => {
    expect(genreListFingerprint([...GENRES, "deckbuilder"])).not.toBe(genreListFingerprint(GENRES));
  });

  it("is today's list's without a list given, a short text", () => {
    expect(genreListFingerprint()).toBe(genreListFingerprint(GENRES));
    expect(genreListFingerprint()).toMatch(/^[0-9a-f]{8}$/);
  });
});
