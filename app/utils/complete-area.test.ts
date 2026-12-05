import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { completeLine } from "./complete-area";

// The Complete area's line (#424; #187 as #189 amends it): the count and the Total Timer as the summary shows it.
describe("completeLine", () => {
  const en = translatorFor("en");
  const de = translatorFor("de");

  it("counts the Challenges and says the Total Timer's time", () => {
    expect(completeLine(en, 8, 14 * 3600 + 31 * 60 + 57))
      .toBe("8 Challenges Won in 14:31:57 on the Total Timer. Share it, or run it again.");
  });

  it("says one Challenge in the singular", () => {
    expect(completeLine(en, 1, 125)).toBe("1 Challenge Won in 02:05 on the Total Timer. Share it, or run it again.");
  });

  it("reads German, in the plural", () => {
    expect(completeLine(de, 8, 14 * 3600 + 31 * 60 + 57))
      .toBe("8 Challenges gewonnen in 14:31:57 auf dem Gesamt-Timer. Teil den Sieg oder spiel nochmal.");
  });

  it("reads German, in the singular", () => {
    expect(completeLine(de, 1, 125)).toBe("1 Challenge gewonnen in 02:05 auf dem Gesamt-Timer. Teil den Sieg oder spiel nochmal.");
  });
});
