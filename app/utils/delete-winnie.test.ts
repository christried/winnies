import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { deleteWinnieBody } from "./delete-winnie";

const en = translatorFor("en");
const de = translatorFor("de");

// The Delete Winnie modal's body names how many Challenges go with the Winnie (#187, #400).
describe("deleteWinnieBody", () => {
  it("says only that it cannot be undone when the Winnie has no Challenges", () => {
    expect(deleteWinnieBody(en, 0)).toBe("This cannot be undone.");
    expect(deleteWinnieBody(de, 0)).toBe("Das lässt sich nicht rückgängig machen.");
  });

  it("names the one Challenge in the singular", () => {
    expect(deleteWinnieBody(en, 1)).toBe("This also deletes its 1 Challenge. This cannot be undone.");
    expect(deleteWinnieBody(de, 1)).toBe("Damit wird auch seine 1 Challenge gelöscht. Das lässt sich nicht rückgängig machen.");
  });

  it("names several Challenges in the plural", () => {
    expect(deleteWinnieBody(en, 8)).toBe("This also deletes its 8 Challenges. This cannot be undone.");
    expect(deleteWinnieBody(de, 3)).toBe("Damit werden auch seine 3 Challenges gelöscht. Das lässt sich nicht rückgängig machen.");
  });
});
