import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { lossCounterView } from "./loss-counter";

const en = translatorFor("en");
const de = translatorFor("de");

describe("lossCounterView", () => {
  it("names an open counter by its count as shown and its Challenge, and its tooltip only repeats the action", () => {
    expect(lossCounterView(en, { losses: 3, subject: "Elden Ring", locked: false })).toEqual({
      label: "3 losses. Record a loss for Elden Ring.",
      word: "losses",
      tooltip: { text: "Record a loss", describes: false },
    });
  });

  it("names a locked counter by its count and its Challenge, and its tooltip says why it does not react", () => {
    expect(lossCounterView(en, { losses: 1, subject: "Elden Ring", locked: true })).toEqual({
      label: "1 loss, Elden Ring",
      word: "loss",
      tooltip: { text: "Won. Losses are locked in.", describes: true },
    });
  });

  it("speaks German", () => {
    expect(lossCounterView(de, { losses: 0, subject: "Hades", locked: true })).toEqual({
      label: "0 Niederlagen, Hades",
      word: "Niederlagen",
      tooltip: { text: "Gewonnen. Niederlagen sind festgeschrieben.", describes: true },
    });
    expect(lossCounterView(de, { losses: 1, subject: "Hades", locked: false }).label).toBe("1 Niederlage. Niederlage für Hades zählen.");
  });
});
