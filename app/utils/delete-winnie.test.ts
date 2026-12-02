import { describe, expect, it } from "vitest";
import { deleteWinnieBody } from "./delete-winnie";

// The Delete Winnie modal's body names how many Challenges go with the Winnie (#187, #400).
describe("deleteWinnieBody", () => {
  it("says only that it cannot be undone when the Winnie has no Challenges", () => {
    expect(deleteWinnieBody(0)).toBe("This cannot be undone.");
  });

  it("names the one Challenge in the singular", () => {
    expect(deleteWinnieBody(1)).toBe("This also deletes its 1 Challenge. This cannot be undone.");
  });

  it("names several Challenges in the plural", () => {
    expect(deleteWinnieBody(8)).toBe("This also deletes its 8 Challenges. This cannot be undone.");
  });
});
