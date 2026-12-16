import { describe, expect, it } from "vitest";
import { gameInFilter } from "./admin-catalog";

// Whether a Game the Admin wrote is still one the list's filter keeps (#702, #712, #832), as the API's filter has it.

describe("gameInFilter", () => {
  const approvedSorted = { review: "approved", fitsNoGenre: false } as const;
  const unreviewedFittingNone = { review: "unreviewed", fitsNoGenre: true } as const;

  it("keeps a Game of the Review filtered", () => {
    expect(gameInFilter(approvedSorted, "approved")).toBe(true);
    expect(gameInFilter(approvedSorted, "unreviewed")).toBe(false);
    expect(gameInFilter(unreviewedFittingNone, "unreviewed")).toBe(true);
  });

  it("keeps a Game that fits no Genre, whatever its Review", () => {
    expect(gameInFilter(unreviewedFittingNone, "fits-no-genre")).toBe(true);
    expect(gameInFilter(approvedSorted, "fits-no-genre")).toBe(false);
  });

  it("keeps every Game with all", () => {
    expect(gameInFilter(approvedSorted, "all")).toBe(true);
    expect(gameInFilter(unreviewedFittingNone, "all")).toBe(true);
  });
});
