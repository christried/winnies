import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { overlayCompleteLine, overlayCounter, overlayTimerState, wonCountText } from "./overlay-card";

const en = translatorFor("en");
const de = translatorFor("de");

describe("wonCountText", () => {
  it("says how many of the Challenges are Won, as the pill under the Overlay's Total reads (#184)", () => {
    expect(wonCountText(en, 2, 5)).toBe("2 / 5 won");
  });

  it("reads 0 / 0 won for a Winnie with no Challenges", () => {
    expect(wonCountText(en, 0, 0)).toBe("0 / 0 won");
  });

  it("speaks German for a German Owner (#545)", () => {
    expect(wonCountText(de, 2, 5)).toBe("2 / 5 gewonnen");
    expect(wonCountText(de, 1, 1)).toBe("1 / 1 gewonnen");
  });
});

describe("overlayCompleteLine", () => {
  it("says every Challenge is Won and counts them, under the Complete banner's heading (#450)", () => {
    expect(overlayCompleteLine(en, 5, 5)).toBe("Every Challenge Won · 5 / 5 won");
  });

  it("says it once in German, without a second \"gewonnen\" (#545)", () => {
    expect(overlayCompleteLine(de, 5, 5)).toBe("Jede Challenge gewonnen · 5 / 5");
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
    expect(overlayCounter({ count: 87, target: 120 })).toEqual({
      count: 87,
      target: 120,
      full: false,
      over: 0,
    });
  });

  it("is full once the count reaches its Target", () => {
    expect(overlayCounter({ count: 150, target: 150 })).toEqual({
      count: 150,
      target: 150,
      full: true,
      over: 0,
    });
  });

  it("carries the Overshoot of a count past its Target", () => {
    expect(overlayCounter({ count: 132, target: 120 })).toEqual({
      count: 132,
      target: 120,
      full: true,
      over: 12,
    });
  });
});
