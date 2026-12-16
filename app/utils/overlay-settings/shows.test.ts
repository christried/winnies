import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { SHOW_SWITCHES, shownSwitches } from "./shows";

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

  it("hide the Players and show Winniebert by default (spec #807)", () => {
    expect(OVERLAY_SETTINGS_DEFAULTS.showPlayers).toBe(false);
    expect(OVERLAY_SETTINGS_DEFAULTS.showWinniebert).toBe(true);
  });
});

// The Overlay's Look (spec #653, #720; frame 26i): Minimal hides the switches of what it never shows, and keeps their values.
describe("the switches a Look shows", () => {
  it("are all of them in Kawaii", () => {
    expect(shownSwitches("kawaii")).toEqual(SHOW_SWITCHES);
  });

  it("are all but the Faces and Winniebert in Minimal", () => {
    expect(shownSwitches("minimal").map(part => part.field)).toEqual([
      "showName",
      "showTotal",
      "showProgress",
      "showTimers",
      "showConditions",
      "showCounters",
      "showLosses",
      "showPinned",
      "showPlayers",
    ]);
  });
});
