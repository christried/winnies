import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { overlayInLook } from "./in-look";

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
    const minimal = { ...OVERLAY_SETTINGS_DEFAULTS, look: "minimal" as const };
    overlayInLook(minimal);
    expect(minimal.showFaces).toBe(true);
    expect(minimal.confetti).toBe(true);
  });
});
