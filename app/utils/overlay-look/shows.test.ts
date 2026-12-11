import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayRowChallenge } from "../overlay-card";
import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { PART_SWITCHES } from "../overlay-settings/shows-parts";
import { overlayRowParts, showsLook } from "./shows";

// What the Overlay shows by its Owner's settings (#689, spec #477 stories 15 to 23, 28, 29; frame 29e): each part on or
// off, the Win Conditions and the Pinned marker off by default (Chris on the design, #744), the rows tighter without
// their Challenge Timers, and never a Note.

function settings(changes: Partial<OverlaySettings> = {}): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    ...changes,
  };
}

const EVERYTHING_ON = settings({ showConditions: true, showPinned: true });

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

describe("the switches of What shows", () => {
  it("are the card's nine parts in the hand-off's order", () => {
    expect(PART_SWITCHES.map(part => part.field)).toEqual([
      "showName",
      "showTotal",
      "showProgress",
      "showTimers",
      "showConditions",
      "showCounters",
      "showLosses",
      "showFaces",
      "showPinned",
    ]);
  });

  it("have no switch for the Notes, which never show", () => {
    expect(PART_SWITCHES.map(part => part.field).join()).not.toMatch(/note/i);
  });
});

describe("a row's parts", () => {
  it("are today's by default: Face, Counter, Losses and Challenge Timer, no Win Condition and no Pinned marker", () => {
    expect(overlayRowParts(ELDEN_RING, settings(), true)).toEqual({
      face: true,
      pin: false,
      condition: null,
      losses: true,
      counter: true,
      timer: true,
      tight: false,
    });
  });

  it("show the Win Condition and the Pinned marker once they are on", () => {
    const parts = overlayRowParts(ELDEN_RING, EVERYTHING_ON, true);
    expect(parts.condition).toBe("No summons, no spirit ashes");
    expect(parts.pin).toBe(true);
  });

  it("have no Win Condition's line for a Challenge without one", () => {
    expect(overlayRowParts({ ...ELDEN_RING, spec: "" }, EVERYTHING_ON, true).condition).toBeNull();
    expect(overlayRowParts({ ...ELDEN_RING, spec: undefined }, EVERYTHING_ON, true).condition).toBeNull();
  });

  it("mark only a Pinned Challenge that is not Won, as the Workspace's tape does", () => {
    expect(overlayRowParts({ ...ELDEN_RING, pinned: false }, EVERYTHING_ON, true).pin).toBe(false);
    expect(overlayRowParts({ ...ELDEN_RING, status: "won" }, EVERYTHING_ON, true).pin).toBe(false);
  });

  it("show the Losses only while the Winnie tracks them and the switch is on", () => {
    expect(overlayRowParts(ELDEN_RING, settings(), false).losses).toBe(false);
    expect(overlayRowParts(ELDEN_RING, settings({ showLosses: false }), true).losses).toBe(false);
  });

  it("show the Counter only for a Challenge with a Target and the switch on", () => {
    expect(overlayRowParts({ ...ELDEN_RING, target: 0 }, settings(), true).counter).toBe(false);
    expect(overlayRowParts(ELDEN_RING, settings({ showCounters: false }), true).counter).toBe(false);
  });

  it("leave out the Face when Faces are off", () => {
    expect(overlayRowParts(ELDEN_RING, settings({ showFaces: false }), true).face).toBe(false);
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
  it("is as today by default", () => {
    expect(showsLook(settings()).attrs).toEqual({});
  });

  it("is marked tight without the Challenge Timers, for the placements that lay the rows out", () => {
    expect(showsLook(settings({ showTimers: false })).attrs).toEqual({ "data-ov-tight": "" });
  });
});
