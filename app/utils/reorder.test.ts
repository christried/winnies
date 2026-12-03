import type { ReorderRow } from "./reorder";
import { describe, expect, it } from "vitest";
import { dragSlot, groupRange, moved, roomShifts, slotTop } from "./reorder";

// Reordering inside a Group (#421, #181): where a dragged row lands, how far its neighbours move and where the dashed
// slot sits. The rows are the Workspace's: 76px high, 14px apart, so one row further is 90px.

const PITCH = 90;

/**
 * Rows of the Workspace's height, one per Group number given, from the top of the list.
 * @param groups each row's Group: 0 Pinned, 1 Open, 2 Won
 * @returns the rows as the list measures them
 */
function rowsOf(groups: number[]): ReorderRow[] {
  return groups.map((group, index) => ({ top: index * PITCH, height: 76, group }));
}

// One Pinned, four Open, three Won: the handoff's sample Winnie.
const SAMPLE = rowsOf([0, 1, 1, 1, 1, 2, 2, 2]);

describe("groupRange", () => {
  it("is the first and the last row of the row's Group", () => {
    expect(groupRange(SAMPLE, 2)).toEqual({ first: 1, last: 4 });
    expect(groupRange(SAMPLE, 7)).toEqual({ first: 5, last: 7 });
  });

  it("is the row itself in a Group of one", () => {
    expect(groupRange(SAMPLE, 0)).toEqual({ first: 0, last: 0 });
  });
});

describe("dragSlot", () => {
  it("stays in its place until the row is more than halfway to the next one", () => {
    expect(dragSlot(SAMPLE, 2, 0)).toBe(2);
    expect(dragSlot(SAMPLE, 2, 44)).toBe(2);
    expect(dragSlot(SAMPLE, 2, -44)).toBe(2);
  });

  it("opens the next slot once the row is more than halfway there", () => {
    expect(dragSlot(SAMPLE, 2, 46)).toBe(3);
    expect(dragSlot(SAMPLE, 2, -46)).toBe(1);
  });

  it("goes as many slots as the row was carried", () => {
    // The handoff's frame 07 holds the row 1.62 rows down.
    expect(dragSlot(SAMPLE, 1, 146)).toBe(3);
    expect(dragSlot(SAMPLE, 4, -260)).toBe(1);
  });

  it("stops at the last row of the Group when the row is carried past it", () => {
    expect(dragSlot(SAMPLE, 2, 400)).toBe(4);
    expect(dragSlot(SAMPLE, 5, 4000)).toBe(7);
  });

  it("stops at the first row of the Group when the row is carried above it", () => {
    expect(dragSlot(SAMPLE, 3, -400)).toBe(1);
    expect(dragSlot(SAMPLE, 6, -4000)).toBe(5);
  });

  it("never leaves its place in a Group of one", () => {
    expect(dragSlot(SAMPLE, 0, 300)).toBe(0);
    expect(dragSlot(SAMPLE, 0, -300)).toBe(0);
  });

  it("measures rows of different heights by the space between them", () => {
    // A phone's wrapped rows: 120px, 160px and 120px high, 14px apart.
    const rows: ReorderRow[] = [
      { top: 0, height: 120, group: 1 },
      { top: 134, height: 160, group: 1 },
      { top: 308, height: 120, group: 1 },
    ];
    // The first row's middle is at 60; the space between the first two rows is centred on 127.
    expect(dragSlot(rows, 0, 66)).toBe(0);
    expect(dragSlot(rows, 0, 68)).toBe(1);
    // The space between the last two is centred on 301.
    expect(dragSlot(rows, 0, 240)).toBe(1);
    expect(dragSlot(rows, 0, 242)).toBe(2);
  });
});

describe("roomShifts", () => {
  it("moves nothing while the row is over its own place", () => {
    expect(roomShifts(SAMPLE, 2, 2)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("moves the rows the dragged one passed on its way down up by one row", () => {
    expect(roomShifts(SAMPLE, 1, 3)).toEqual([0, 0, -90, -90, 0, 0, 0, 0]);
  });

  it("moves the rows the dragged one passed on its way up down by one row", () => {
    expect(roomShifts(SAMPLE, 4, 2)).toEqual([0, 0, 90, 90, 0, 0, 0, 0]);
  });

  it("makes room for the dragged row's own height", () => {
    const rows: ReorderRow[] = [
      { top: 0, height: 120, group: 1 },
      { top: 134, height: 160, group: 1 },
      { top: 308, height: 120, group: 1 },
    ];
    expect(roomShifts(rows, 0, 2)).toEqual([0, -134, -134]);
    expect(roomShifts(rows, 1, 0)).toEqual([174, 0, 0]);
  });
});

describe("slotTop", () => {
  it("is the row's own top while it is over its place", () => {
    expect(slotTop(SAMPLE, 2, 2)).toBe(180);
  });

  it("is the top of the row whose place it takes", () => {
    expect(slotTop(SAMPLE, 1, 3)).toBe(270);
    expect(slotTop(SAMPLE, 4, 2)).toBe(180);
  });

  it("ends where the row it passed on the way down ended, whatever the heights", () => {
    const rows: ReorderRow[] = [
      { top: 0, height: 120, group: 1 },
      { top: 134, height: 160, group: 1 },
    ];
    // The second row moves up to 0 and ends at 160; after the gap the dragged row starts at 174.
    expect(slotTop(rows, 0, 1)).toBe(174);
  });
});

describe("moved", () => {
  it("takes the item out of its place and puts it in the slot", () => {
    expect(moved(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moved(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("returns a new list and leaves the given one alone", () => {
    const ids = ["a", "b"];
    expect(moved(ids, 0, 0)).toEqual(["a", "b"]);
    expect(moved(ids, 0, 1)).not.toBe(ids);
    expect(ids).toEqual(["a", "b"]);
  });
});
