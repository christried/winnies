import { describe, expect, it } from "vitest";
import { SHOW_SWITCHES } from "./shows";
import { WINNIEBERT_SWITCHES } from "./shows-winniebert";

describe("Winniebert's switch on What shows (#694, frame 29a)", () => {
  it("turns showWinniebert on or off, with its line under it", () => {
    expect(WINNIEBERT_SWITCHES).toEqual([
      {
        field: "showWinniebert",
        icon: expect.any(String),
        title: "overlaySettings.shows.winniebert",
        note: "overlaySettings.shows.winniebertNote",
      },
    ]);
  });

  it("is the last of the switches, as the hand-off orders them", () => {
    expect(SHOW_SWITCHES.at(-1)?.field).toBe("showWinniebert");
  });
});
