import { describe, expect, it } from "vitest";
import { isWonNews } from "./won-news";

// Whether more Won Challenges are news, to cheer and to announce (spec #517, stories 6, 8 and 13).

describe("isWonNews", () => {
  it("is news when a Challenge was Won", () => {
    expect(isWonNews({ won: 1, takenBack: 0 }, { won: 2, takenBack: 0 })).toBe(true);
  });

  it("is none when a refused un-win was put back: the row is Won again, and the toast says so", () => {
    expect(isWonNews({ won: 1, takenBack: 0 }, { won: 2, takenBack: 1 })).toBe(false);
  });

  it("is none when a refused Won was put back, or nothing was Won", () => {
    expect(isWonNews({ won: 2, takenBack: 0 }, { won: 1, takenBack: 1 })).toBe(false);
    expect(isWonNews({ won: 2, takenBack: 0 }, { won: 1, takenBack: 0 })).toBe(false);
    expect(isWonNews({ won: 2, takenBack: 3 }, { won: 2, takenBack: 3 })).toBe(false);
  });

  it("is news again for the Won after a change was put back", () => {
    expect(isWonNews({ won: 1, takenBack: 1 }, { won: 2, takenBack: 1 })).toBe(true);
  });
});
