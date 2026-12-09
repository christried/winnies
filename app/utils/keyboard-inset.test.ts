import { describe, expect, it } from "vitest";
import { keyboardInset } from "./keyboard-inset";

describe("keyboardInset", () => {
  it("is nothing while no keyboard is up", () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 844, visualTop: 0 })).toEqual({ top: 0, bottom: 0 });
  });

  it("is the keyboard's height under a visual viewport that shrank from the bottom", () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 508, visualTop: 0 })).toEqual({ top: 0, bottom: 336 });
  });

  it("keeps the part of the layout the browser scrolled away above the visual viewport", () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 508, visualTop: 120 })).toEqual({ top: 120, bottom: 216 });
  });

  it("is never negative, as a pinch zoom or a rounding can make it", () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 844.4, visualTop: -0.2 })).toEqual({ top: 0, bottom: 0 });
  });
});
