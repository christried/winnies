import { describe, expect, it } from "vitest";
import { chipDrags, chipMayDrag, dropChange, dropTargetOf } from "./player-drag";

describe("a press on a chip", () => {
  it("drags once it has moved 6px, whichever way: less is a click that opens the menu", () => {
    expect(chipDrags(5, 0)).toBe(false);
    expect(chipDrags(3, 4)).toBe(false);
    expect(chipDrags(6, 0)).toBe(true);
    expect(chipDrags(0, -6)).toBe(true);
    expect(chipDrags(-5, 5)).toBe(true);
  });

  it("may drag with a mouse's main button, a finger or a pen, never another button", () => {
    expect(chipMayDrag({ pointerType: "mouse", button: 0 })).toBe(true);
    expect(chipMayDrag({ pointerType: "touch", button: 0 })).toBe(true);
    expect(chipMayDrag({ pointerType: "pen", button: 0 })).toBe(true);
    expect(chipMayDrag({ pointerType: "mouse", button: 2 })).toBe(false);
  });
});

describe("where a carried chip would land", () => {
  it("an Open row takes it", () => {
    expect(dropTargetOf({ row: "c1", wonRow: false, noDrop: false })).toEqual({ kind: "row", challengeId: "c1" });
  });

  it("a Won row and the add form take nothing", () => {
    expect(dropTargetOf({ row: "c1", wonRow: true, noDrop: false })).toEqual({ kind: "none" });
    expect(dropTargetOf({ row: null, wonRow: false, noDrop: true })).toEqual({ kind: "none" });
  });

  it("anywhere off the list sends it back to the Bench", () => {
    expect(dropTargetOf({ row: null, wonRow: false, noDrop: false })).toEqual({ kind: "bench" });
  });
});

describe("what a drop changes", () => {
  it("from the Bench onto a row adds the Player there", () => {
    expect(dropChange(null, { kind: "row", challengeId: "c1" }, [])).toEqual({ target: "c1", mode: "add" });
  });

  it("from one row onto another moves the Player from the one it came from", () => {
    expect(dropChange("c1", { kind: "row", challengeId: "c2" }, ["c1"])).toEqual({ target: "c2", mode: "move", from: "c1" });
  });

  it("off the list sends the Player to the Bench, off every Challenge they stand on (spec #481 stories 22, 31)", () => {
    expect(dropChange("c1", { kind: "bench" }, ["c1"])).toEqual({ target: "bench", mode: "add" });
  });

  it("back where it came from, or where nothing takes it, changes nothing", () => {
    expect(dropChange("c1", { kind: "row", challengeId: "c1" }, ["c1"])).toBeNull();
    expect(dropChange(null, { kind: "bench" }, [])).toBeNull();
    expect(dropChange("c1", { kind: "none" }, ["c1"])).toBeNull();
    expect(dropChange(null, { kind: "none" }, [])).toBeNull();
  });

  it("from the Bench onto a row the Player already stands on changes nothing (spec #849 story 8)", () => {
    expect(dropChange(null, { kind: "row", challengeId: "c2" }, ["c1", "c2"])).toBeNull();
    expect(dropChange(null, { kind: "row", challengeId: "c3" }, ["c1", "c2"])).toEqual({ target: "c3", mode: "add" });
  });

  it("from one row onto another the Player also stands on still moves them off the one it came from", () => {
    expect(dropChange("c1", { kind: "row", challengeId: "c2" }, ["c1", "c2"])).toEqual({ target: "c2", mode: "move", from: "c1" });
  });
});
