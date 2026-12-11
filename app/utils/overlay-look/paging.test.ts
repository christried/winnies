import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { overlayPaging } from "./paging";

// How the Overlay pages by its Owner's settings (#688, spec #477 stories 25, 39, 40): the chosen Challenges a page, or
// what fits the 1920 × 1080 source when that is fewer (Chris on the design #744), the chosen seconds, and the Won
// Challenges at the end or hidden. The expected counts are worked out from the hand-off's Overlay lengths at M
// (`frames/kit/winnies-kit.css`, the `.ov` pieces): the card's 22 px padding, 14 px between its parts, the name on two
// lines of 28 px × 1.38, the 96 px Total Timer, 66 px rows 10 px apart (77.35 px with a Win Condition line), the 20 px
// dots; every length times the size, inside the 1080 px less the two 48 px safe margins.

function settings(changes: Partial<OverlaySettings> = {}): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    ...changes,
  };
}
const noPlayers = { players: false };

describe("the Challenges a page", () => {
  it("is the chosen count by default", () => {
    expect(overlayPaging(settings(), noPlayers).size).toBe(5);
    expect(overlayPaging(settings({ perPage: 3 }), noPlayers).size).toBe(3);
  });

  it("fits all eight at M, today's size", () => {
    expect(overlayPaging(settings({ perPage: 8 }), noPlayers).size).toBe(8);
  });

  it("fits eight at M with the Win Conditions on", () => {
    expect(overlayPaging(settings({ perPage: 8, showConditions: true }), noPlayers).size).toBe(8);
  });

  it("holds what fits when the chosen count does not: 7 at L, 5 at XL", () => {
    expect(overlayPaging(settings({ perPage: 8, size: "l" }), noPlayers).size).toBe(7);
    expect(overlayPaging(settings({ perPage: 8, size: "xl" }), noPlayers).size).toBe(5);
  });

  it("holds 4 at XL with the Win Conditions on, as frame 29c draws it", () => {
    expect(overlayPaging(settings({ perPage: 8, size: "xl", showConditions: true }), noPlayers).size).toBe(4);
  });

  it("holds the chosen count when it is fewer than what fits", () => {
    expect(overlayPaging(settings({ perPage: 3, size: "xl", showConditions: true }), noPlayers).size).toBe(3);
  });

  it("fits more where the rows tighten without their Challenge Timers", () => {
    expect(overlayPaging(settings({ perPage: 8, size: "xl", showTimers: false }), noPlayers).size).toBe(6);
  });

  it("fits more without the header's name and progress", () => {
    expect(overlayPaging(settings({
      perPage: 8,
      size: "xl",
      showName: false,
      showProgress: false,
    }), noPlayers).size).toBe(6);
  });

  it("fits fewer in the sidebar, whose rows take two lines", () => {
    expect(overlayPaging(settings({ perPage: 8, placement: "sidebar-right", showConditions: true }), noPlayers).size).toBe(5);
  });

  it("fits fewer when the rows carry their Players' chips", () => {
    expect(overlayPaging(settings({ perPage: 8 }), { players: true }).size).toBe(6);
  });

  it("holds at least one Challenge, whatever fits", () => {
    expect(overlayPaging(settings({
      perPage: 3,
      size: "xl",
      placement: "sidebar-left",
      showConditions: true,
    }), { players: true }).size).toBeGreaterThanOrEqual(1);
  });
});

describe("the seconds a page", () => {
  it("are the chosen seconds", () => {
    expect(overlayPaging(settings(), noPlayers).ms).toBe(10_000);
    expect(overlayPaging(settings({ pageSeconds: 5 }), noPlayers).ms).toBe(5_000);
    expect(overlayPaging(settings({ pageSeconds: 30 }), noPlayers).ms).toBe(30_000);
  });
});

describe("the Won Challenges", () => {
  it("stand at the end by default, and leave the pages when hidden", () => {
    expect(overlayPaging(settings(), noPlayers).hideWon).toBe(false);
    expect(overlayPaging(settings({ won: "hidden" }), noPlayers).hideWon).toBe(true);
  });
});
