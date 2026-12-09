import type { Group } from "../../shared/utils/sort-challenge";
import type { ReorderRow } from "./reorder";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import {
  cancelledSentence,
  dragSlot,
  droppedSentence,
  EDGE_SPEED,
  EDGE_ZONE,
  edgeScroll,
  edgeSentence,
  groupPlace,
  groupRange,
  keyStep,
  moved,
  movedSentence,
  pickedSentence,
  pressDrags,
  pressMayDrag,
  roomShifts,
  slotTop,
} from "./reorder";

// Reordering inside a Group (#421, #181): where a dragged row lands, how far its neighbours move and where the dashed
// slot sits. The rows are the Workspace's: 76px high, 14px apart, so one row further is 90px.

const PITCH = 90;

/**
 * Rows of the Workspace's height, one per Group given, from the top of the list.
 * @param groups each row's Group
 * @returns the rows as the list measures them
 */
function rowsOf(groups: Group[]): ReorderRow[] {
  return groups.map((group, index) => ({ top: index * PITCH, height: 76, group }));
}

// One Pinned, four Open, three Won: the handoff's sample Winnie.
const SAMPLE = rowsOf([
  "pinned",
  "open",
  "open",
  "open",
  "open",
  "won",
  "won",
  "won",
]);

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
      { top: 0, height: 120, group: "open" },
      { top: 134, height: 160, group: "open" },
      { top: 308, height: 120, group: "open" },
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
      { top: 0, height: 120, group: "open" },
      { top: 134, height: 160, group: "open" },
      { top: 308, height: 120, group: "open" },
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
      { top: 0, height: 120, group: "open" },
      { top: 134, height: 160, group: "open" },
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

// A press on a row's body (#663): a mouse or a pen drags the row once the press has moved, and a press that does not
// move is a click.
describe("a press on a row", () => {
  it("may drag it with a mouse's main button or a pen", () => {
    expect(pressMayDrag({ pointerType: "mouse", button: 0 })).toBe(true);
    expect(pressMayDrag({ pointerType: "pen", button: 0 })).toBe(true);
  });

  it("never drags it with a finger, which scrolls the page, or with another button", () => {
    expect(pressMayDrag({ pointerType: "touch", button: 0 })).toBe(false);
    expect(pressMayDrag({ pointerType: "mouse", button: 1 })).toBe(false);
    expect(pressMayDrag({ pointerType: "mouse", button: 2 })).toBe(false);
    // A pen's eraser.
    expect(pressMayDrag({ pointerType: "pen", button: 5 })).toBe(false);
  });

  it("stays a click until it has moved more than 5px, whichever way", () => {
    expect(pressDrags(0, 0)).toBe(false);
    expect(pressDrags(5, 0)).toBe(false);
    expect(pressDrags(0, -5)).toBe(false);
    expect(pressDrags(3, 4)).toBe(false);
    expect(pressDrags(0, 6)).toBe(true);
    expect(pressDrags(-6, 0)).toBe(true);
    expect(pressDrags(4, -4)).toBe(true);
  });
});

// A row carried to the window's top or bottom edge scrolls the page with it (#670): faster the closer it is, and not at
// all away from the edges. The window here is a phone's, 844px high.
describe("edgeScroll", () => {
  const HEIGHT = 844;

  it("scrolls nothing while the pointer is away from both edges", () => {
    expect(edgeScroll(EDGE_ZONE, HEIGHT)).toBe(0);
    expect(edgeScroll(HEIGHT / 2, HEIGHT)).toBe(0);
    expect(edgeScroll(HEIGHT - EDGE_ZONE, HEIGHT)).toBe(0);
  });

  it("scrolls up near the top and down near the bottom", () => {
    expect(edgeScroll(EDGE_ZONE - 10, HEIGHT)).toBeLessThan(0);
    expect(edgeScroll(HEIGHT - EDGE_ZONE + 10, HEIGHT)).toBeGreaterThan(0);
  });

  it("goes faster the closer the pointer is to the edge, up to its most at the edge and past it", () => {
    expect(edgeScroll(10, HEIGHT)).toBeLessThan(edgeScroll(40, HEIGHT));
    expect(edgeScroll(0, HEIGHT)).toBe(-EDGE_SPEED);
    expect(edgeScroll(-50, HEIGHT)).toBe(-EDGE_SPEED);
    expect(edgeScroll(HEIGHT, HEIGHT)).toBe(EDGE_SPEED);
    expect(edgeScroll(HEIGHT + 50, HEIGHT)).toBe(EDGE_SPEED);
  });
});

// The keyboard (#422): positions are counted inside the row's Group, and a step never leaves it.
const GROUPS = SAMPLE.map(row => row.group!);

describe("groupPlace", () => {
  it("is the row's position and its Group's size, counted inside the Group", () => {
    expect(groupPlace(GROUPS, 2)).toEqual({ position: 2, count: 4, group: "open" });
    expect(groupPlace(GROUPS, 0)).toEqual({ position: 1, count: 1, group: "pinned" });
    expect(groupPlace(GROUPS, 7)).toEqual({ position: 3, count: 3, group: "won" });
  });
});

describe("keyStep", () => {
  it("is the place one row up or down inside the Group", () => {
    expect(keyStep(GROUPS, 2, -1)).toBe(1);
    expect(keyStep(GROUPS, 2, 1)).toBe(3);
  });

  it("is null at the Group's edge, also where another Group follows", () => {
    expect(keyStep(GROUPS, 1, -1)).toBeNull();
    expect(keyStep(GROUPS, 4, 1)).toBeNull();
    expect(keyStep(GROUPS, 0, 1)).toBeNull();
    expect(keyStep(GROUPS, 7, 1)).toBeNull();
    expect(keyStep(GROUPS, 0, -1)).toBeNull();
  });
});

describe("the announced sentences", () => {
  const en = translatorFor("en");
  const de = translatorFor("de");
  const place = { position: 2, count: 4, group: "open" } as const;

  it("says the row is picked up, where it is and which keys move it", () => {
    expect(pickedSentence(en, "Super Mario 64", place)).toBe(
      "Super Mario 64 picked up. Position 2 of 4 in Open. Arrow keys move it, Space drops it, Escape cancels.",
    );
  });

  it("says where a step took the row", () => {
    expect(movedSentence(en, "Super Mario 64", { ...place, position: 3 })).toBe("Super Mario 64, position 3 of 4.");
  });

  it("says where the row was dropped", () => {
    expect(droppedSentence(en, "Super Mario 64", place)).toBe("Super Mario 64 dropped at position 2 of 4.");
  });

  it("says the row is back where it started", () => {
    expect(cancelledSentence(en, "Super Mario 64", place)).toBe("Reorder cancelled. Super Mario 64 is back at position 2.");
  });

  it("says which edge of its Group stopped the row", () => {
    expect(edgeSentence(en, -1, "pinned")).toBe("Top of Pinned. It can’t go higher.");
    expect(edgeSentence(en, 1, "won")).toBe("Bottom of Won. It can’t go lower.");
  });

  it("says every step in German, the Group by its German name", () => {
    expect(pickedSentence(de, "Super Mario 64", place)).toBe(
      "Super Mario 64 aufgehoben. Position 2 von 4 in der Gruppe Offen. Pfeiltasten verschieben, Leertaste legt ab, Escape bricht ab.",
    );
    expect(movedSentence(de, "Super Mario 64", { ...place, position: 3 })).toBe("Super Mario 64, Position 3 von 4.");
    expect(droppedSentence(de, "Super Mario 64", place)).toBe("Super Mario 64 abgelegt auf Position 2 von 4.");
    expect(cancelledSentence(de, "Super Mario 64", place)).toBe("Sortieren abgebrochen. Super Mario 64 ist wieder auf Position 2.");
    expect(edgeSentence(de, -1, "pinned")).toBe("Ganz oben in der Gruppe Angepinnt. Höher geht’s nicht.");
    expect(edgeSentence(de, 1, "won")).toBe("Ganz unten in der Gruppe Gewonnen. Tiefer geht’s nicht.");
  });
});
