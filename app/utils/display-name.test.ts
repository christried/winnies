import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { displayNameProblem } from "./display-name";

const en = translatorFor("en");
const de = translatorFor("de");

// The Profile's Display name field (#613): a save is refused before it is sent, in the reader's language.
describe("displayNameProblem", () => {
  it("lets a name of 1 to 30 characters through, counted without the blanks around it", () => {
    expect(displayNameProblem(en, "K")).toBeNull();
    expect(displayNameProblem(en, "a".repeat(30))).toBeNull();
    expect(displayNameProblem(en, `   ${"a".repeat(30)}   `)).toBeNull();
  });

  it("asks for a name when there is none, also when it is only blanks", () => {
    expect(displayNameProblem(en, "")).toBe("Give yourself a name.");
    expect(displayNameProblem(en, "   ")).toBe("Give yourself a name.");
    expect(displayNameProblem(de, "")).toBe("Gib dir einen Namen.");
  });

  it("refuses a name over 30 characters, and counts it", () => {
    expect(displayNameProblem(en, "a".repeat(41))).toBe("Keep it to 30 characters. This one has 41.");
    expect(displayNameProblem(de, "a".repeat(31))).toBe("Maximal 30 Zeichen. Dieser hat 31.");
  });
});
