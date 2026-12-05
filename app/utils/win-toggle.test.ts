import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { winToggleTooltip } from "./win-toggle";

// The words are spec #495's (#510), written out so the test can disagree with the module. "Mark Won" repeats the toggle's
// name, so it describes nothing; the Won words say what a press does, so a screen reader hears them as the description.
const EXPECTED = [
  [
    false,
    false,
    { text: "Mark Won", describes: false },
  ],
  [
    false,
    true,
    { text: "Mark Won", describes: false },
  ],
  [
    true,
    false,
    { text: "Un-win: back to Open", describes: true },
  ],
  [
    true,
    true,
    { text: "Un-win: Counter goes one below its Target", describes: true },
  ],
] as const;

describe("win toggle tooltip", () => {
  it.each(EXPECTED)("won %s, counter %s", (won, counter, words) => {
    expect(winToggleTooltip(translatorFor("en"), won, counter)).toEqual(words);
  });

  it.each([
    [false, false, "Als gewonnen markieren"],
    [true, false, "Rückgängig: zurück zu Offen"],
    [true, true, "Rückgängig: Der Zähler geht eins unter sein Ziel"],
  ] as const)("reads German: won %s, counter %s", (won, counter, text) => {
    expect(winToggleTooltip(translatorFor("de"), won, counter).text).toBe(text);
  });
});
