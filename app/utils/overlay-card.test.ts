import { describe, expect, it } from "vitest";
import { overlayCounter, overlayTimerState, wonCountText } from "./overlay-card";

describe("wonCountText", () => {
  it("says how many of the Challenges are Won, as the pill under the Overlay's Total reads (#184)", () => {
    expect(wonCountText(2, 5)).toBe("2 / 5 won");
  });

  it("reads 0 / 0 won for a Winnie with no Challenges", () => {
    expect(wonCountText(0, 0)).toBe("0 / 0 won");
  });
});

describe("overlayTimerState", () => {
  it.each([
    ["not-started", "notStarted"],
    ["running", "running"],
    ["paused", "paused"],
    ["complete", "complete"],
  ] as const)("a %s Winnie's Total Timer reads %s", (state, timer) => {
    expect(overlayTimerState(state)).toBe(timer);
  });
});

describe("overlayCounter", () => {
  it("shows nothing for a Challenge without a Target", () => {
    expect(overlayCounter({ count: 0, target: 0 })).toBeNull();
  });

  it("shows the count and the Target", () => {
    expect(overlayCounter({ count: 87, target: 120 })).toEqual({ count: 87, target: 120, full: false });
  });

  it("is full once the count reaches its Target", () => {
    expect(overlayCounter({ count: 150, target: 150 })).toEqual({ count: 150, target: 150, full: true });
  });
});
