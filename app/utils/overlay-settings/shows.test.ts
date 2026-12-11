import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { SHOW_SWITCHES } from "./shows";

// The switches of What shows (#689, #694, #695; frame 29a).

describe("the switches of What shows", () => {
  it("are the card's nine parts, the Players and Winniebert, in the hand-off's order", () => {
    expect(SHOW_SWITCHES.map(part => part.field)).toEqual([
      "showName",
      "showTotal",
      "showProgress",
      "showTimers",
      "showConditions",
      "showCounters",
      "showLosses",
      "showFaces",
      "showPinned",
      "showPlayers",
      "showWinniebert",
    ]);
  });

  it("have no switch for the Notes, which never show", () => {
    expect(SHOW_SWITCHES.map(part => part.field).join()).not.toMatch(/note/i);
  });

  it("have a line under Progress, the Challenge Timers, Losses, the Players and Winniebert", () => {
    expect(SHOW_SWITCHES.filter(part => part.note).map(part => part.note)).toEqual([
      "overlaySettings.shows.progressNote",
      "overlaySettings.shows.timersNote",
      "overlaySettings.shows.lossesNote",
      "overlaySettings.shows.playersNote",
      "overlaySettings.shows.winniebertNote",
    ]);
  });

  it("show the Players and hide Winniebert by default", () => {
    expect(OVERLAY_SETTINGS_DEFAULTS.showPlayers).toBe(true);
    expect(OVERLAY_SETTINGS_DEFAULTS.showWinniebert).toBe(false);
  });
});
