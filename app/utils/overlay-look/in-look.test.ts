import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { lookDraws, overlayInLook } from "./in-look";

// The Overlay's settings as its Look draws them (spec #653 stories 39–52, #720): Minimal shows no Faces, no Winniebert
// and no confetti, whatever their switches say; the switches themselves are not written.

describe("overlayInLook", () => {
  it("leaves Kawaii's settings as they are", () => {
    const kawaii = { ...OVERLAY_SETTINGS_DEFAULTS, showWinniebert: true };
    expect(overlayInLook(kawaii)).toEqual(kawaii);
  });

  it("turns the Faces, Winniebert and the confetti off in Minimal, and nothing else", () => {
    const minimal = { ...OVERLAY_SETTINGS_DEFAULTS, showWinniebert: true, look: "minimal" as const };
    expect(overlayInLook(minimal)).toEqual({
      ...minimal,
      showFaces: false,
      showWinniebert: false,
      confetti: false,
    });
  });

  it("does not write the settings it is handed", () => {
    const minimal = { ...OVERLAY_SETTINGS_DEFAULTS, showFaces: true, look: "minimal" as const };
    overlayInLook(minimal);
    expect(minimal.showFaces).toBe(true);
    expect(minimal.confetti).toBe(true);
  });
});

// One list of what Minimal leaves out, which the settings page's switches and the Overlay both read.
describe("lookDraws", () => {
  it("draws every switch's part in Kawaii", () => {
    for (const field of [
      "showFaces",
      "showWinniebert",
      "confetti",
      "showName",
    ] as const)
      expect(lookDraws("kawaii", field), field).toBe(true);
  });

  it("draws no Faces, no Winniebert and no confetti in Minimal, and every other part", () => {
    expect(lookDraws("minimal", "showFaces")).toBe(false);
    expect(lookDraws("minimal", "showWinniebert")).toBe(false);
    expect(lookDraws("minimal", "confetti")).toBe(false);
    expect(lookDraws("minimal", "showName")).toBe(true);
    expect(lookDraws("minimal", "showPlayers")).toBe(true);
  });
});
