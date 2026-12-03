import { describe, expect, it } from "vitest";
import { completeLine } from "./complete-area";

// The Complete area's line (#424; #187 as #189 amends it): the count and the Total Timer as the summary shows it.
describe("completeLine", () => {
  it("counts the Challenges and says the Total Timer's time", () => {
    expect(completeLine(8, 14 * 3600 + 31 * 60 + 57))
      .toBe("8 Challenges Won in 14:31:57 on the Total Timer. Share it, or run it again.");
  });

  it("says one Challenge in the singular", () => {
    expect(completeLine(1, 125)).toBe("1 Challenge Won in 02:05 on the Total Timer. Share it, or run it again.");
  });
});
