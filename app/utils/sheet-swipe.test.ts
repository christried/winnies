import { describe, expect, it } from "vitest";
import { sheetDragOffset, swipeCloses } from "./sheet-swipe";

describe("swipeCloses", () => {
  it("closes a sheet dragged down by a third of its height", () => {
    expect(swipeCloses({ dy: 100, height: 300, ms: 600 })).toBe(true);
  });

  it("closes a tall sheet once it has travelled 120 px", () => {
    expect(swipeCloses({ dy: 120, height: 800, ms: 600 })).toBe(true);
  });

  it("keeps a sheet dragged only a little", () => {
    expect(swipeCloses({ dy: 60, height: 300, ms: 600 })).toBe(false);
  });

  it("closes on a quick flick down, short as it is", () => {
    expect(swipeCloses({ dy: 40, height: 600, ms: 60 })).toBe(true);
  });

  it("keeps a sheet pushed up", () => {
    expect(swipeCloses({ dy: -200, height: 300, ms: 60 })).toBe(false);
  });

  it("keeps a sheet on a tap, which moves nothing", () => {
    expect(swipeCloses({ dy: 0, height: 300, ms: 0 })).toBe(false);
  });
});

describe("sheetDragOffset", () => {
  it("follows the finger down", () => {
    expect(sheetDragOffset(80)).toBe(80);
  });

  it("never lifts the sheet off the bottom edge", () => {
    expect(sheetDragOffset(-40)).toBe(0);
  });
});
