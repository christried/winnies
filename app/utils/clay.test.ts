import { describe, expect, it } from "vitest";
import { clayCursor } from "./clay";

// The cursor of a clay control (#726): not-allowed only on an off control that says why, progress on a busy one.
describe("the cursor of a clay control", () => {
  it("is the pointing hand when idle and the progress cursor when busy", () => {
    expect(clayCursor(false, false)).toBe("cursor-pointer");
    expect(clayCursor(false, true)).toBe("cursor-progress");
  });

  it("is dimmed, with the arrow, when disabled and silent about why", () => {
    expect(clayCursor(true, false)).toBe("opacity-45");
    expect(clayCursor(true, true)).toBe("opacity-45");
  });

  it("is not-allowed when disabled and it says why", () => {
    expect(clayCursor(true, false, true)).toBe("cursor-not-allowed opacity-45");
  });
});
