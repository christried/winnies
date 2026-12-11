import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { MOTION_SETTING_ATTRIBUTES } from "../motion/types";
import { motionLook, overlayMotion } from "./motion";

// The Overlay's motion settings on its surface root (#693, spec #477 stories 48 to 51): Full or Calm, and the confetti.

describe("overlayMotion", () => {
  it("sets nothing for the defaults, Full with the confetti on", () => {
    expect(overlayMotion(OVERLAY_SETTINGS_DEFAULTS)).toEqual({
      "data-motion-preset": null,
      "data-confetti": null,
    });
  });

  it.each([
    ["full", true, null, null],
    ["calm", true, "calm", null],
    ["full", false, null, "off"],
    ["calm", false, "calm", "off"],
  ] as const)("%s with the confetti %s gives the preset %s and the confetti %s", (motion, confetti, preset, off) => {
    expect(overlayMotion({ motion, confetti })).toEqual({
      "data-motion-preset": preset,
      "data-confetti": off,
    });
  });

  it("sets exactly the attributes the motion engine watches", () => {
    expect(Object.keys(overlayMotion(OVERLAY_SETTINGS_DEFAULTS)).sort()).toEqual([...MOTION_SETTING_ATTRIBUTES].sort());
  });

  it("puts nothing on the card's frame: motion is the surface's", () => {
    expect(motionLook({ ...OVERLAY_SETTINGS_DEFAULTS, motion: "calm", confetti: false })).toEqual({ attrs: {}, vars: {} });
  });
});
