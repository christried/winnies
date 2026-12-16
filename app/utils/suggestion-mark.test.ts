import { describe, expect, it } from "vitest";
import { suggestionMark } from "./suggestion-mark";

// The typed part of a suggestion, marked (spec #213, 03-components.md `combobox`): the first word of the name that starts
// with the first typed word, as the Catalog's key reads both, cut at the name's own characters.
describe("suggestionMark", () => {
  it.each([
    [
      "Counter-Strike 2",
      "count",
      ["", "Count", "er-Strike 2"],
    ],
    [
      "Counter-Strike 2",
      "strike",
      ["Counter-", "Strike", " 2"],
    ],
    [
      "The Dark Pictures",
      "dark s",
      ["The ", "Dark", " Pictures"],
    ],
    [
      "Pokémon Red",
      "poke",
      ["", "Poké", "mon Red"],
    ],
    [
      "POKEMON",
      "Pokém",
      ["", "POKEM", "ON"],
    ],
    [
      "Assassin's Creed",
      "assassins",
      ["", "Assassin's", " Creed"],
    ],
    [
      "Assassin’s Creed",
      "assassin",
      ["", "Assassin", "’s Creed"],
    ],
    [
      "Ｓｕｐｅｒ Mario",
      "super",
      ["", "Ｓｕｐｅｒ", " Mario"],
    ],
    [
      "ゼルダの伝説",
      "ゼルダ",
      ["", "ゼルダ", "の伝説"],
    ],
    [
      "Dark Souls",
      "  DARK ",
      ["", "Dark", " Souls"],
    ],
  ])("marks %s for %s", (name, typed, parts) => {
    expect(suggestionMark(name, typed)).toEqual(parts);
  });

  it.each([
    ["Dark Souls", "ark"],
    ["Assassin's Creed", "s"],
    ["Dark Souls", ""],
    ["🎮🏆", "🎮"],
  ])("marks nothing in %s for %s", (name, typed) => {
    expect(suggestionMark(name, typed)).toBeNull();
  });
});
