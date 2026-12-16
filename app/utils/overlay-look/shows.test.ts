import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayRowChallenge } from "../overlay-card";
import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { overlayRowParts, showsLook } from "./shows";

// What the Overlay shows by its Owner's settings (#689, spec #477 stories 15 to 23, 28, 29; frame 29e): each part on or
// off, by default the run with its Variants and Pinned marker and without Losses and Faces (spec #807 stories 26, 27),
// the rows tighter without their Challenge Timers, and never a Note.

function settings(changes: Partial<OverlaySettings> = {}): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    ...changes,
  };
}

const EVERYTHING_ON = settings({ showLosses: true, showFaces: true });

const ELDEN_RING: OverlayRowChallenge = {
  id: "elden",
  game: "Elden Ring",
  spec: "No summons, no spirit ashes",
  status: "active",
  pinned: true,
  count: 3,
  target: 5,
  losses: 2,
  accumulatedSeconds: 60,
  runningSince: null,
};

describe("a row's parts", () => {
  it("are the run's by default: Pinned marker, Variant, Counter and Challenge Timer, no Face and no Losses", () => {
    expect(overlayRowParts(ELDEN_RING, settings(), true)).toEqual({
      face: false,
      pin: true,
      condition: "No summons, no spirit ashes",
      losses: false,
      counter: true,
      timer: true,
      tight: false,
    });
  });

  it("leave out the Variant and the Pinned marker once they are off", () => {
    const parts = overlayRowParts(ELDEN_RING, settings({ showConditions: false, showPinned: false }), true);
    expect(parts.condition).toBeNull();
    expect(parts.pin).toBe(false);
  });

  it("show the Face and the Losses once they are on", () => {
    const parts = overlayRowParts(ELDEN_RING, EVERYTHING_ON, true);
    expect(parts.face).toBe(true);
    expect(parts.losses).toBe(true);
  });

  it("have no Variant's line for a Challenge without one", () => {
    expect(overlayRowParts({ ...ELDEN_RING, spec: "" }, EVERYTHING_ON, true).condition).toBeNull();
    expect(overlayRowParts({ ...ELDEN_RING, spec: undefined }, EVERYTHING_ON, true).condition).toBeNull();
  });

  it("mark only a Pinned Challenge that is not Won, as the Workspace's tape does", () => {
    expect(overlayRowParts({ ...ELDEN_RING, pinned: false }, EVERYTHING_ON, true).pin).toBe(false);
    expect(overlayRowParts({ ...ELDEN_RING, status: "won" }, EVERYTHING_ON, true).pin).toBe(false);
  });

  it("show the Losses only while the Winnie tracks them and the switch is on", () => {
    expect(overlayRowParts(ELDEN_RING, EVERYTHING_ON, false).losses).toBe(false);
    expect(overlayRowParts(ELDEN_RING, settings({ showLosses: false }), true).losses).toBe(false);
  });

  it("show the Counter only for a Challenge with a Target and the switch on", () => {
    expect(overlayRowParts({ ...ELDEN_RING, target: 0 }, settings(), true).counter).toBe(false);
    expect(overlayRowParts(ELDEN_RING, settings({ showCounters: false }), true).counter).toBe(false);
  });

  it("leave out the Face when Faces are off", () => {
    expect(overlayRowParts(ELDEN_RING, settings({ showFaces: false }), true).face).toBe(false);
    expect(overlayRowParts(ELDEN_RING, EVERYTHING_ON, true).face).toBe(true);
  });

  it("tighten without the Challenge Timers", () => {
    const parts = overlayRowParts(ELDEN_RING, settings({ showTimers: false }), true);
    expect(parts.timer).toBe(false);
    expect(parts.tight).toBe(true);
  });

  it("are the game alone with everything off but the names", () => {
    const names = settings({
      showTotal: false,
      showProgress: false,
      showTimers: false,
      showCounters: false,
      showLosses: false,
      showFaces: false,
      showConditions: false,
      showPinned: false,
    });
    expect(overlayRowParts(ELDEN_RING, names, true)).toEqual({
      face: false,
      pin: false,
      condition: null,
      losses: false,
      counter: false,
      timer: false,
      tight: true,
    });
  });
});

describe("the card's frame", () => {
  it("is plain by default", () => {
    expect(showsLook(settings()).attrs).toEqual({});
  });

  it("is marked tight without the Challenge Timers", () => {
    expect(showsLook(settings({ showTimers: false })).attrs).toEqual({ "data-ov-tight": "" });
  });
});
