import { describe, expect, it } from "vitest";
import { firstStop, nextFocusIndex } from "./focus-trap";

describe("nextFocusIndex", () => {
  it("has nowhere to go when the modal has no tabbable element", () => {
    expect(nextFocusIndex(0, -1, false)).toBe(-1);
    expect(nextFocusIndex(0, -1, true)).toBe(-1);
  });

  // The active element is the dialog itself or <body> (-1): Tab enters at the start, Shift+Tab at the end.
  it("enters at the first stop on Tab and at the last on Shift+Tab when the focus is on no stop", () => {
    expect(nextFocusIndex(3, -1, false)).toBe(0);
    expect(nextFocusIndex(3, -1, true)).toBe(2);
  });

  it("stays on the only stop both ways", () => {
    expect(nextFocusIndex(1, 0, false)).toBe(0);
    expect(nextFocusIndex(1, 0, true)).toBe(0);
  });

  it.each([
    [0, 1],
    [1, 2],
    [2, 0],
  ])("tab from stop %i of 3 goes to %i, wrapping at the end", (from, to) => {
    expect(nextFocusIndex(3, from, false)).toBe(to);
  });

  it.each([
    [0, 2],
    [1, 0],
    [2, 1],
  ])("shift+Tab from stop %i of 3 goes to %i, wrapping at the start", (from, to) => {
    expect(nextFocusIndex(3, from, true)).toBe(to);
  });
});

/**
 * A Tab stop with the given attributes; nothing else of it is read.
 * @param attributes the attributes it has
 * @returns the stand-in
 */
function stopWith(...attributes: string[]) {
  return ({
    hasAttribute: (name: string) => attributes.includes(name),
  }) as unknown as HTMLElement;
}

describe("firstStop", () => {
  // A cut text's own stop (#823) would show its bubble unasked, and the first Esc would close the bubble, not the dialog.
  it("passes a cut text's own stop by for the first control", () => {
    const copy = stopWith();
    expect(firstStop([
      stopWith("data-cut-text"),
      copy,
      stopWith(),
    ])).toBe(copy);
  });

  it("takes a cut text's stop when the dialog has no other", () => {
    const cut = stopWith("data-cut-text");
    expect(firstStop([cut])).toBe(cut);
  });

  it("has none in a dialog without a stop", () => {
    expect(firstStop([])).toBeUndefined();
  });
});
