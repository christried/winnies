import { describe, expect, it } from "vitest";
import { sheetPull, swipeCloses } from "./sheet";

describe("sheetPull", () => {
  it("follows a finger that pulls the sheet down", () => {
    expect(sheetPull(100, 160)).toBe(60);
  });

  it("never lifts the sheet above where it rests", () => {
    expect(sheetPull(100, 40)).toBe(0);
  });
});

describe("swipeCloses", () => {
  it("closes the sheet once the pull reaches 80px", () => {
    expect(swipeCloses(80)).toBe(true);
    expect(swipeCloses(200)).toBe(true);
  });

  it("lets a shorter pull spring back", () => {
    expect(swipeCloses(79)).toBe(false);
    expect(swipeCloses(0)).toBe(false);
  });
});
