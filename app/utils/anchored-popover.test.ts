import { afterEach, describe, expect, it, vi } from "vitest";
import { anchorPositioningSupported, fallbackPlacement } from "./anchored-popover";

// A box is placed with `position-area`: the check asks for that property, not for `anchor-name`, which Chromium shipped
// before it (as `inset-area`) and which would put a browser in between on the anchored branch with nowhere to go.
describe("anchorPositioningSupported", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is false where only `anchor-name` is known", () => {
    vi.stubGlobal("CSS", {
      supports: (property: string) => property === "anchor-name",
    });
    expect(anchorPositioningSupported()).toBe(false);
  });

  it("is true where `position-area` is known", () => {
    vi.stubGlobal("CSS", {
      supports: (property: string) => property === "position-area",
    });
    expect(anchorPositioningSupported()).toBe(true);
  });

  it("is false where there is no `CSS` (the server)", () => {
    vi.stubGlobal("CSS", undefined);
    expect(anchorPositioningSupported()).toBe(false);
  });
});

function box(left: number, top: number, width = 40, height = 40) {
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
  };
}

describe("fallbackPlacement below the trigger (a menu)", () => {
  const size = { width: 260, height: 200 };
  const viewport = { width: 1000, height: 800 };
  const below = (align: "start" | "end", margin?: number) => ({
    side: "below" as const,
    align,
    gap: 12,
    margin,
  });

  it("puts the box below the trigger with the right edge lined up for `end`", () => {
    expect(fallbackPlacement(box(600, 100), size, viewport, below("end")))
      .toEqual({ top: 152, left: 380, side: "below" });
  });

  it("lines up the left edge for `start`", () => {
    expect(fallbackPlacement(box(100, 100), size, viewport, below("start")))
      .toEqual({ top: 152, left: 100, side: "below" });
  });

  it("goes above the trigger when it does not fit below and does fit above", () => {
    expect(fallbackPlacement(box(100, 650), size, viewport, below("start")))
      .toEqual({ top: 438, left: 100, side: "above" });
  });

  it("stays below when it fits neither way", () => {
    const tall = { width: 260, height: 700 };
    expect(fallbackPlacement(box(100, 400), tall, viewport, below("start"))).toMatchObject({ top: 452, side: "below" });
  });

  it("keeps the box inside the viewport at both sides", () => {
    expect(fallbackPlacement(box(2, 100), size, viewport, below("end", 16)).left).toBe(16);
    expect(fallbackPlacement(box(980, 100), size, viewport, below("start", 16)).left).toBe(1000 - 260 - 16);
  });

  it("keeps 8px from the edges when no margin is given", () => {
    expect(fallbackPlacement(box(2, 100), size, viewport, below("end")).left).toBe(8);
  });
});

describe("fallbackPlacement above the trigger, centred (a tooltip)", () => {
  const viewport = { width: 1440, height: 900 };
  const bubble = { width: 100, height: 30 };
  const above = { side: "above" as const, align: "center" as const, gap: 10 };

  it("centres the box above the trigger with the gap", () => {
    expect(fallbackPlacement(box(600, 400, 52, 52), bubble, viewport, above))
      .toEqual({ left: 626 - 50, top: 400 - 10 - 30, side: "above" });
  });

  it("stays above when exactly the margin is left above, and goes below one pixel earlier", () => {
    const top = 8 + 10 + 30;
    expect(fallbackPlacement(box(600, top, 52, 52), bubble, viewport, above)).toMatchObject({ top: 8, side: "above" });
    expect(fallbackPlacement(box(600, top - 1, 52, 52), bubble, viewport, above))
      .toEqual({ left: 576, top: top - 1 + 52 + 10, side: "below" });
  });

  it("clamps a trigger at either edge to the 8px margin", () => {
    expect(fallbackPlacement(box(0, 400, 52, 52), bubble, viewport, above).left).toBe(8);
    expect(fallbackPlacement(box(1440 - 52, 400, 52, 52), bubble, viewport, above).left).toBe(1440 - 8 - 100);
  });

  it("puts a box wider than the viewport less both margins at the left margin", () => {
    const wide = { width: 1440 - 16 + 1, height: 30 };
    expect(fallbackPlacement(box(700, 400, 52, 52), wide, viewport, above).left).toBe(8);
  });

  it("stays above when there is room neither above nor below", () => {
    const tall = { width: 100, height: 600 };
    expect(fallbackPlacement(box(600, 300, 52, 300), tall, viewport, above))
      .toMatchObject({ top: 300 - 10 - 600, side: "above" });
  });
});
