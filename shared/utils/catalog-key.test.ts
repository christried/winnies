import { describe, expect, it } from "vitest";
import { catalogKey } from "./catalog-key";

// What counts as the same game (ADR 0011, spec #213 stories 29-36): two texts are one Game when their keys are equal.
describe("catalogKey", () => {
  it.each([
    [
      "case",
      "Elden Ring",
      "elden ring",
      "elden ring",
    ],
    [
      "accents",
      "Pokémon",
      "Pokemon",
      "pokemon",
    ],
    [
      "an apostrophe",
      "Assassin's Creed",
      "Assassins Creed",
      "assassins creed",
    ],
    [
      "a typographic apostrophe",
      "Assassin’s Creed",
      "Assassins Creed",
      "assassins creed",
    ],
    [
      "a hyphen",
      "Counter-Strike",
      "counter strike",
      "counter strike",
    ],
    [
      "stray spaces",
      "  Elden   Ring ",
      "Elden Ring",
      "elden ring",
    ],
    [
      "punctuation",
      "Super Mario Bros.: The Lost Levels!",
      "super mario bros the lost levels",
      "super mario bros the lost levels",
    ],
    [
      "full-width letters",
      "ＺＥＬＤＡ",
      "zelda",
      "zelda",
    ],
  ])("does not split a game by %s", (_what, one, other, key) => {
    expect(catalogKey(one)).toBe(key);
    expect(catalogKey(other)).toBe(key);
  });

  it("keeps real variants apart", () => {
    expect(catalogKey("CS2")).toBe("cs2");
    expect(catalogKey("Counter-Strike 2")).toBe("counter strike 2");
  });

  it.each([
    ["Japanese", "ゼルダの伝説", "ゼルダの伝説"],
    ["Korean", "메이플스토리", "메이플스토리"],
    ["Cyrillic, lower-cased", "Ведьмак 3", "ведьмак 3"],
    ["Greek, with its final sigma", "ΟΔΥΣΣΕΑΣ", "οδυσσεας"],
    ["Arabic digits as digits", "لعبة ٣", "لعبة ٣"],
  ])("keeps the letters and digits of %s", (_script, text, key) => {
    expect(catalogKey(text)).toBe(key);
  });

  it("keeps the voicing marks of Japanese, which are no accents", () => {
    expect(catalogKey("ゼルダ")).not.toBe(catalogKey("セルダ"));
  });

  it.each([
    ["emoji only", " 🎮🏆 ", "🎮🏆"],
    ["symbols only", "?!?", "?!?"],
    ["symbols with a space between", "★ ☆", "★ ☆"],
  ])("falls back to the trimmed, lower-cased text for %s", (_what, text, key) => {
    expect(catalogKey(text)).toBe(key);
  });

  it("lets emoji beside words drop out like punctuation", () => {
    expect(catalogKey("🎮 Elden Ring 🏆")).toBe("elden ring");
  });
});
