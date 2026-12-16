import type { PagingEvent, PagingRow, PagingStep } from "./overlay-paging";
import { describe, expect, it } from "vitest";
import { pagedRows, pageFill, pageOf, pageRowCount, pageSizes, pagingAfter, pagingStart, shownRows } from "./overlay-paging";

const AT = Date.parse("2026-03-01T12:00:00Z");

const NOTHING = { kind: "rest" };
const wait = (ms: number) => ({ kind: "wait", ms });

/**
 * A Winnie's Challenges "c1", "c2" and so on in their stored order, the named ones Won.
 * @param count how many Challenges
 * @param won the ids of the Won ones
 * @returns the Challenges, unsorted
 */
function list(count: number, ...won: string[]): PagingRow[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `c${i + 1}`,
    status: won.includes(`c${i + 1}`)
      ? "won" as const
      : "todo" as const,
    pinned: false,
    position: i,
  }));
}
const timer = (at: number, challenges: PagingRow[] = []): PagingEvent => ({ kind: "timer", rows: challenges, at });
function rows(count: number, at: number): PagingEvent {
  return {
    kind: "rows",
    rows: list(count),
    at,
  };
}
function wons(ids: string[], challenges: PagingRow[], at: number): PagingEvent {
  return {
    kind: "wons",
    ids,
    rows: challenges,
    at,
  };
}
const ids = (challenges: PagingRow[]) => challenges.map(c => c.id);

/**
 * The step after a row of events.
 * @param step the step to start from
 * @param events what happens, in order
 * @returns the last event's step
 */
function from(step: PagingStep, ...events: PagingEvent[]): PagingStep {
  for (const event of events)
    step = pagingAfter(step.state, event);
  return step;
}

describe("one page", () => {
  it("shows five Challenges on one page, with no dots and no rotation", () => {
    const step = pagingStart(5, AT);
    expect(step.state).toMatchObject({ page: 0, pages: 1 });
    expect(step.action).toEqual(NOTHING);
    expect(pageFill(step.state, AT)).toBeNull();
  });

  it("is one page with no Challenges at all", () => {
    expect(pagingStart(0, AT).state).toMatchObject({ page: 0, pages: 1 });
    expect(pagingStart(0, AT).action).toEqual(NOTHING);
  });

  it("does not rotate when a timer fires anyway", () => {
    const step = pagingAfter(pagingStart(5, AT).state, timer(AT + 10_000));
    expect(step.state).toMatchObject({ page: 0, turn: 0 });
    expect(step.action).toEqual(NOTHING);
  });
});

describe("the even split", () => {
  it.each([
    [
      1,
      [1],
    ],
    [
      5,
      [5],
    ],
    [
      6,
      [3, 3],
    ],
    [
      7,
      [4, 3],
    ],
    [
      8,
      [4, 4],
    ],
    [
      9,
      [5, 4],
    ],
    [
      10,
      [5, 5],
    ],
    [
      11,
      [4, 4, 3],
    ],
    [
      13,
      [5, 4, 4],
    ],
    [
      16,
      [4, 4, 4, 4],
    ],
    [
      21,
      [5, 4, 4, 4, 4],
    ],
    [
      50,
      [5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
    ],
  ])("deals %i Challenges as %j", (count, sizes) => {
    expect(pageSizes(count)).toEqual(sizes);
  });

  it.each(Array.from({ length: 50 }, (_, i) => i + 1))("deals %i Challenges evenly, the fuller pages first", (count) => {
    const sizes = pageSizes(count);
    expect(sizes).toHaveLength(Math.ceil(count / 5));
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(count);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(5);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(sizes).toEqual(sizes.toSorted((a, b) => b - a));
  });

  it("has one empty page for no Challenges", () => {
    expect(pageSizes(0)).toEqual([0]);
  });

  it("gives the card the rows of its fullest page", () => {
    expect(pageRowCount(0)).toBe(0);
    expect(pageRowCount(3)).toBe(3);
    expect(pageRowCount(5)).toBe(5);
    expect(pageRowCount(6)).toBe(3);
    expect(pageRowCount(7)).toBe(4);
    expect(pageRowCount(11)).toBe(4);
    expect(pageRowCount(14)).toBe(5);
  });
});

describe("several pages", () => {
  it("cuts seven Challenges into pages of 4 and 3, in the order given", () => {
    const rows = ["a", "b", "c", "d", "e", "f", "g"];
    expect(pageOf(rows, 0)).toEqual(["a", "b", "c", "d"]);
    expect(pageOf(rows, 1)).toEqual(["e", "f", "g"]);
  });

  it("cuts eleven Challenges into pages of 4, 4 and 3", () => {
    const rows = [
      "a",
      "b",
      "c",
      "d",
      "e",
      "f",
      "g",
      "h",
      "i",
      "j",
      "k",
    ];
    expect(pageOf(rows, 0)).toEqual(["a", "b", "c", "d"]);
    expect(pageOf(rows, 1)).toEqual(["e", "f", "g", "h"]);
    expect(pageOf(rows, 2)).toEqual(["i", "j", "k"]);
  });

  it("deals the rows again when a Challenge is added or deleted", () => {
    const ten = [
      "a",
      "b",
      "c",
      "d",
      "e",
      "f",
      "g",
      "h",
      "i",
      "j",
    ];
    expect(pageOf(ten, 1)).toEqual(["f", "g", "h", "i", "j"]);
    expect(pageOf(ten.slice(0, 9), 1)).toEqual(["f", "g", "h", "i"]);
    expect(pageOf([...ten, "k"], 1)).toEqual(["e", "f", "g", "h"]);
  });

  it("starts on page 1 of 2 and waits 10 s", () => {
    const step = pagingStart(8, AT);
    expect(step.state).toMatchObject({ page: 0, pages: 2, turn: 0 });
    expect(step.action).toEqual(wait(10_000));
  });

  it("fills the active dot from empty over the 10 s", () => {
    const { state } = pagingStart(8, AT);
    expect(pageFill(state, AT)).toEqual({ from: 0, ms: 10_000 });
    expect(pageFill(state, AT + 6500)).toEqual({ from: 0.65, ms: 3500 });
  });
});

describe("the rotation", () => {
  it("flips to the next page when the 10 s are over, and waits 10 s again", () => {
    const step = from(pagingStart(8, AT), timer(AT + 10_000));
    expect(step.state).toMatchObject({
      page: 1,
      pages: 2,
      since: AT + 10_000,
      turn: 1,
    });
    expect(step.action).toEqual(wait(10_000));
    expect(pageFill(step.state, AT + 10_000)).toEqual({ from: 0, ms: 10_000 });
  });

  it("goes round from the last page to the first", () => {
    const step = from(pagingStart(11, AT), timer(AT + 10_000), timer(AT + 20_000), timer(AT + 30_000));
    expect(step.state).toMatchObject({ page: 0, pages: 3, turn: 3 });
  });

  it("does not flip on a timer that fires early, and waits out the rest", () => {
    const step = from(pagingStart(8, AT), timer(AT + 4000));
    expect(step.state).toMatchObject({ page: 0, turn: 0 });
    expect(step.action).toEqual(wait(6000));
  });
});

describe("a changed page count", () => {
  /**
   * Eight Challenges, flipped to page 2 at AT + 10 s.
   * @returns the step after the flip
   */
  const onPage2 = () => from(pagingStart(8, AT), timer(AT + 10_000));

  it("stays on page 1 when a Challenge is added, with no flip and the 10 s running on", () => {
    const step = from(pagingStart(8, AT), rows(11, AT + 4000));
    expect(step.state).toMatchObject({
      page: 0,
      pages: 3,
      since: AT,
      turn: 0,
    });
    expect(step.action).toEqual(wait(6000));
  });

  it("stays on page 2 while it still exists", () => {
    const step = from(onPage2(), rows(6, AT + 13_000));
    expect(step.state).toMatchObject({
      page: 1,
      pages: 2,
      since: AT + 10_000,
      turn: 1,
    });
    expect(step.action).toEqual(wait(7000));
  });

  it("goes back to page 1 in place when page 2 is gone, and stops rotating", () => {
    const step = from(onPage2(), rows(5, AT + 13_000));
    expect(step.state).toMatchObject({ page: 0, pages: 1, turn: 1 });
    expect(step.action).toEqual(NOTHING);
    expect(pageFill(step.state, AT + 13_000)).toBeNull();
  });

  it("goes back to page 1 when page 3 is gone, and gives it its 10 s from then", () => {
    const three = from(pagingStart(11, AT), timer(AT + 10_000), timer(AT + 20_000));
    expect(three.state.page).toBe(2);
    const step = from(three, rows(10, AT + 22_000));
    expect(step.state).toMatchObject({
      page: 0,
      pages: 2,
      since: AT + 22_000,
      turn: 2,
    });
    expect(step.action).toEqual(wait(10_000));
  });

  it("starts rotating with its first 10 s when a sixth Challenge makes a second page", () => {
    const step = from(pagingStart(5, AT), rows(6, AT + 30_000));
    expect(step.state).toMatchObject({
      page: 0,
      pages: 2,
      since: AT + 30_000,
      turn: 0,
    });
    expect(step.action).toEqual(wait(10_000));
  });

  it("changes nothing when the count stays (an edit, a reorder, a poll that changed nothing)", () => {
    const before = onPage2();
    const step = pagingAfter(before.state, rows(8, AT + 12_000));
    expect(step.state).toBe(before.state);
    expect(step.action).toEqual(wait(8000));
  });
});

describe("a Won on the page on show", () => {
  const five = list(5, "c2");
  /**
   * Five Challenges on one page, the second Won by a poll at AT + 3 s.
   * @returns the step after the poll
   */
  const won = () => from(pagingStart(5, AT), wons(["c2"], five, AT + 3000));

  it("shows the stamp at once, with no flip, for 2.7 s: its landing and the 2.2 s it is held", () => {
    const step = won();
    expect(step.state).toMatchObject({
      page: 0,
      turn: 0,
      stamp: { id: "c2", phase: "show" },
      queue: [],
    });
    expect(step.action).toEqual(wait(2700));
  });

  it("keeps the Won row in its slot, as a Won row, while the stamp shows", () => {
    const shown = shownRows(five, won().state);
    expect(ids(shown)).toEqual(["c1", "c2", "c3", "c4", "c5"]);
    expect(shown[1]!.status).toBe("won");
  });

  it("lets the stamp leave after the 2.7 s, the row still in its slot", () => {
    const step = from(won(), timer(AT + 5700, five));
    expect(step.state.stamp).toMatchObject({ id: "c2", phase: "leave" });
    expect(step.action).toEqual(wait(240));
    expect(ids(shownRows(five, step.state))).toEqual(["c1", "c2", "c3", "c4", "c5"]);
  });

  it("lets the row go down to the Won Group once the stamp has left", () => {
    const step = from(won(), timer(AT + 5700, five), timer(AT + 5940, five));
    expect(step.state).toMatchObject({ stamp: null, queue: [] });
    expect(step.action).toEqual(NOTHING);
    expect(ids(shownRows(five, step.state))).toEqual(["c1", "c3", "c4", "c5", "c2"]);
  });

  it("waits out the rest when a timer fires early", () => {
    const step = from(won(), timer(AT + 4000, five));
    expect(step.state.stamp).toMatchObject({ id: "c2", phase: "show" });
    expect(step.action).toEqual(wait(1700));
  });
});

describe("the pause", () => {
  const eight = list(8, "c2");
  /**
   * Eight Challenges on two pages, the second Won 4 s into page 1.
   * @returns the step after the poll
   */
  const won = () => from(pagingStart(8, AT), wons(["c2"], eight, AT + 4000));

  it("holds the rotation while the stamp shows: page 1 is not flipped when its 10 s are over", () => {
    const step = from(won(), timer(AT + 6700, eight), timer(AT + 6940, eight));
    // 4 s + 2.7 s + 0.24 s is short of 10 s; a stamp that began at 9 s shows the same.
    const late = from(pagingStart(8, AT), wons(["c2"], eight, AT + 9000), timer(AT + 10_000, eight));
    expect(late.state).toMatchObject({
      page: 0,
      turn: 0,
      stamp: { phase: "show" },
    });
    expect(late.action).toEqual(wait(1700));
    expect(step.state).toMatchObject({ page: 0, turn: 0, stamp: null });
  });

  it("freezes the dot's fill where it stood", () => {
    const { state } = won();
    expect(pageFill(state, AT + 4000)).toEqual({ from: 0.4, ms: 0 });
    expect(pageFill(state, AT + 6000)).toEqual({ from: 0.4, ms: 0 });
  });

  it("stays on the page afterwards and starts the 10 s from zero", () => {
    const step = from(won(), timer(AT + 6700, eight), timer(AT + 6940, eight));
    expect(step.state).toMatchObject({ page: 0, since: AT + 6940, turn: 0 });
    expect(step.action).toEqual(wait(10_000));
    expect(pageFill(step.state, AT + 6940)).toEqual({ from: 0, ms: 10_000 });
    expect(from(step, timer(AT + 16_940, eight)).state).toMatchObject({ page: 1, turn: 1 });
  });
});

describe("a Won on another page", () => {
  const eight = list(8, "c7");
  /**
   * Eight Challenges on two pages, the seventh Won while page 1 shows.
   * @returns the step after the poll
   */
  const won = () => from(pagingStart(8, AT), wons(["c7"], eight, AT + 4000));

  it("flips the card to the Won row's page first, the row not yet Won on it", () => {
    const step = won();
    expect(step.state).toMatchObject({
      page: 1,
      turn: 1,
      stamp: { id: "c7", phase: "flip" },
    });
    expect(step.action).toEqual(wait(1320));
    const shown = shownRows(eight, step.state);
    expect(ids(pageOf(shown, 1))).toEqual(["c5", "c6", "c7", "c8"]);
    expect(shown[6]!.status).toBe("todo");
    // The new page's dot waits empty.
    expect(pageFill(step.state, AT + 5000)).toEqual({ from: 0, ms: 0 });
  });

  it("shows the stamp once the flip has landed", () => {
    const step = from(won(), timer(AT + 5320, eight));
    expect(step.state).toMatchObject({
      page: 1,
      turn: 1,
      stamp: { id: "c7", phase: "show" },
    });
    expect(step.action).toEqual(wait(2700));
    expect(shownRows(eight, step.state)[6]!.status).toBe("won");
  });

  it("stays on that page afterwards, with its 10 s from zero", () => {
    const step = from(won(), timer(AT + 5320, eight), timer(AT + 8020, eight), timer(AT + 8260, eight));
    expect(step.state).toMatchObject({
      page: 1,
      turn: 1,
      since: AT + 8260,
      stamp: null,
    });
    expect(step.action).toEqual(wait(10_000));
  });

  it("finds a Won row's page by the slot it holds, not by the Won Group it will go to", () => {
    // c2 is Won on page 1 of 2: its place in the Won Group is on page 2, its slot on page 1.
    const two = list(8, "c2");
    const step = from(pagingStart(8, AT), wons(["c2"], two, AT + 1000));
    expect(step.state).toMatchObject({
      page: 0,
      turn: 0,
      stamp: { phase: "show" },
    });
  });

  it("finds the page by the even split: the fifth of eight is on page 2", () => {
    const fifth = list(8, "c5");
    const step = from(pagingStart(8, AT), wons(["c5"], fifth, AT + 1000));
    expect(step.state).toMatchObject({
      page: 1,
      turn: 1,
      stamp: { id: "c5", phase: "flip" },
    });
  });
});

describe("the queue", () => {
  const eight = list(8, "c2", "c7");
  /**
   * Eight Challenges on two pages, the second and the seventh Won by one poll.
   * @returns the step after the poll
   */
  const both = () => from(pagingStart(8, AT), wons(["c2", "c7"], eight, AT + 1000));

  it("plays the first of two Wons of one poll and keeps the second waiting, its row still open", () => {
    const step = both();
    expect(step.state).toMatchObject({
      page: 0,
      stamp: { id: "c2", phase: "show" },
      queue: ["c7"],
    });
    const shown = shownRows(eight, step.state);
    expect(ids(shown)).toEqual([
      "c1",
      "c2",
      "c3",
      "c4",
      "c5",
      "c6",
      "c7",
      "c8",
    ]);
    expect(shown.map(c => c.status)).toEqual([
      "todo",
      "won",
      "todo",
      "todo",
      "todo",
      "todo",
      "todo",
      "todo",
    ]);
  });

  it("gives the first row the time of its travel, then plays the second in Workspace order, with its own flip", () => {
    const left = from(both(), timer(AT + 3700, eight), timer(AT + 3940, eight));
    expect(left.state).toMatchObject({
      page: 0,
      stamp: { id: "c7", phase: "settle" },
      queue: [],
    });
    expect(left.action).toEqual(wait(1330));
    // c2 has gone down behind the open rows; c7 holds its slot, now the sixth.
    expect(ids(shownRows(eight, left.state))).toEqual([
      "c1",
      "c3",
      "c4",
      "c5",
      "c6",
      "c7",
      "c8",
      "c2",
    ]);

    const flip = from(left, timer(AT + 5270, eight));
    expect(flip.state).toMatchObject({
      page: 1,
      turn: 1,
      stamp: { id: "c7", phase: "flip" },
    });
    const shows = from(flip, timer(AT + 6590, eight));
    expect(shows.state.stamp).toMatchObject({ id: "c7", phase: "show" });
    const done = from(shows, timer(AT + 9290, eight), timer(AT + 9530, eight));
    expect(done.state).toMatchObject({
      page: 1,
      stamp: null,
      queue: [],
      since: AT + 9530,
    });
    expect(ids(shownRows(eight, done.state))).toEqual([
      "c1",
      "c3",
      "c4",
      "c5",
      "c6",
      "c8",
      "c2",
      "c7",
    ]);
  });

  it("queues a Won that arrives during a stamp behind it", () => {
    const one = from(pagingStart(8, AT), wons(["c2"], list(8, "c2"), AT + 1000));
    const step = from(one, wons(["c7"], eight, AT + 2000));
    expect(step.state).toMatchObject({
      stamp: { id: "c2", phase: "show" },
      queue: ["c7"],
    });
    expect(step.action).toEqual(wait(1700));
  });

  it("does not queue a Won twice", () => {
    const step = from(both(), wons(["c2", "c7"], eight, AT + 2000));
    expect(step.state).toMatchObject({
      stamp: { id: "c2" },
      queue: ["c7"],
    });
  });

  it("drops a waiting Won that was taken back or deleted before its turn", () => {
    const back = list(8, "c2");
    const step = from(both(), timer(AT + 3700, back), timer(AT + 3940, back));
    expect(step.state).toMatchObject({ stamp: null, queue: [], page: 0 });
    expect(step.action).toEqual(wait(10_000));
  });

  it("keeps the page count current while it queues", () => {
    const step = from(pagingStart(5, AT), wons(["c2"], list(6, "c2"), AT + 1000));
    expect(step.state).toMatchObject({
      pages: 2,
      stamp: { id: "c2", phase: "show" },
    });
  });
});

describe("no stamp", () => {
  it("has none on a card that has just loaded, whatever is Won already", () => {
    expect(pagingStart(8, AT).state).toMatchObject({ stamp: null, queue: [] });
  });

  it("changes nothing for a poll with no Won in it", () => {
    const before = pagingStart(8, AT);
    const step = pagingAfter(before.state, wons([], list(8), AT + 4000));
    expect(step.state).toBe(before.state);
    expect(step.action).toEqual(wait(6000));
  });

  it("shows an un-won row back among the open ones, with no hold", () => {
    const { state } = pagingStart(5, AT);
    expect(ids(shownRows(list(5, "c1"), state))).toEqual(["c2", "c3", "c4", "c5", "c1"]);
    expect(ids(shownRows(list(5), state))).toEqual(["c1", "c2", "c3", "c4", "c5"]);
  });
});

describe("the Complete entrance", () => {
  const eight = list(8, "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8");
  /**
   * Eight Challenges on two pages, the last open one Won 4 s into page 1 by the poll that shows the first completion.
   * @returns the step after the poll
   */
  const completed = () => from(pagingStart(8, AT), {
    kind: "wons",
    ids: ["c1"],
    complete: true,
    rows: eight,
    at: AT + 4000,
  });
  /**
   * The completing Won's stamp shown and left.
   * @returns the step at AT + 6940
   */
  const stamped = () => from(completed(), timer(AT + 6700, eight), timer(AT + 6940, eight));

  it("plays the completing Won's stamp first, with the entrance still to come", () => {
    const step = completed();
    expect(step.state).toMatchObject({
      stamp: { id: "c1", phase: "show" },
      entrance: { phase: "due" },
    });
    expect(step.action).toEqual(wait(2700));
  });

  it("begins the entrance when the stamp has left, until the banner has landed 0.9 s later", () => {
    const step = stamped();
    expect(step.state).toMatchObject({
      stamp: null,
      entrance: { phase: "on", until: AT + 7840 },
    });
    expect(step.action).toEqual(wait(900));
  });

  it("holds the rotation and the dot's fill through the entrance", () => {
    const step = from(stamped(), timer(AT + 7000, eight));
    expect(step.state).toMatchObject({
      page: 0,
      turn: 0,
      entrance: { phase: "on" },
    });
    expect(step.action).toEqual(wait(840));
    expect(pageFill(step.state, AT + 7500)).toEqual({ from: 0.4, ms: 0 });
  });

  it("runs the rotation as normal once the banner has landed, its 10 s from zero", () => {
    const step = from(stamped(), timer(AT + 7840, eight));
    expect(step.state).toMatchObject({
      page: 0,
      since: AT + 7840,
      entrance: null,
      paused: null,
    });
    expect(step.action).toEqual(wait(10_000));
    expect(from(step, timer(AT + 17_840, eight)).state).toMatchObject({ page: 1, turn: 1 });
  });

  it("plays a Won that arrives during the entrance after it, with its own stamp", () => {
    const during = from(stamped(), wons(["c2"], eight, AT + 7000));
    expect(during.state).toMatchObject({
      stamp: null,
      queue: ["c2"],
      entrance: { phase: "on" },
    });
    expect(from(during, timer(AT + 7840, eight)).state).toMatchObject({
      entrance: null,
      stamp: { id: "c2" },
    });
  });

  it("plays the stamp of a completing Challenge that was added and Won since the last snapshot first, in the slot it shows open", () => {
    // Four Won on one page; the snapshot after an outage brings a fifth, Won already, and the first completion.
    const five = list(5, "c1", "c2", "c3", "c4", "c5");
    const step = from(pagingStart(4, AT), {
      kind: "wons",
      ids: ["c5"],
      complete: true,
      rows: five,
      at: AT + 4000,
    });
    expect(step.state).toMatchObject({
      stamp: { id: "c5", phase: "show" },
      entrance: { phase: "due" },
    });
    expect(from(step, timer(AT + 6700, five), timer(AT + 6940, five)).state).toMatchObject({
      stamp: null,
      entrance: { phase: "on" },
    });
  });

  it("begins at once when the first completion comes with no Won to stamp (the last open Challenge deleted)", () => {
    const step = from(pagingStart(8, AT), {
      kind: "wons",
      ids: [],
      complete: true,
      rows: eight,
      at: AT + 4000,
    });
    expect(step.state).toMatchObject({
      stamp: null,
      paused: AT + 4000,
      entrance: { phase: "on", until: AT + 4900 },
    });
    expect(step.action).toEqual(wait(900));
  });

  it("has none for a Complete again: the stamp only, then the rotation", () => {
    const step = from(pagingStart(8, AT), wons(["c1"], eight, AT + 4000), timer(AT + 6700, eight), timer(AT + 6940, eight));
    expect(step.state).toMatchObject({ stamp: null, entrance: null, paused: null });
    expect(step.action).toEqual(wait(10_000));
  });

  it("has none on a card that has just loaded Complete", () => {
    expect(pagingStart(8, AT).state.entrance).toBeNull();
  });
});

// The Owner's paging (#688, spec #477 stories 25, 39, 40): Challenges and seconds a page, and the Won Challenges at the
// end or hidden.
const paging = (size: number, ms = 10_000, hideWon = false) => ({ size, ms, hideWon });
function config(next: ReturnType<typeof paging>, challenges: PagingRow[], at: number): PagingEvent {
  return {
    kind: "config",
    config: next,
    rows: challenges,
    at,
  };
}

describe("the chosen Challenges a page", () => {
  it.each([
    [
      3,
      8,
      [3, 3, 2],
    ],
    [
      3,
      7,
      [3, 2, 2],
    ],
    [
      4,
      8,
      [4, 4],
    ],
    [
      6,
      8,
      [4, 4],
    ],
    [
      7,
      8,
      [4, 4],
    ],
    [
      8,
      8,
      [8],
    ],
    [
      8,
      9,
      [5, 4],
    ],
    [
      3,
      3,
      [3],
    ],
  ])("deals %i a page: %i Challenges as %j", (size, count, sizes) => {
    expect(pageSizes(count, size)).toEqual(sizes);
    expect(pageRowCount(count, size)).toBe(sizes[0]);
  });

  it("cuts eight Challenges into pages of 3, 3 and 2", () => {
    const rows = ["a", "b", "c", "d", "e", "f", "g", "h"];
    expect(pageOf(rows, 0, 3)).toEqual(["a", "b", "c"]);
    expect(pageOf(rows, 1, 3)).toEqual(["d", "e", "f"]);
    expect(pageOf(rows, 2, 3)).toEqual(["g", "h"]);
  });

  it("starts on page 1 of 3 at 3 a page", () => {
    const step = pagingStart(8, AT, paging(3));
    expect(step.state).toMatchObject({ page: 0, pages: 3 });
    expect(step.action).toEqual(wait(10_000));
  });

  it("shows eight Challenges on one page at 8 a page, with no rotation", () => {
    const step = pagingStart(8, AT, paging(8));
    expect(step.state).toMatchObject({ page: 0, pages: 1 });
    expect(step.action).toEqual(NOTHING);
  });

  it("deals the pages again in place when the count changes, staying on a page that is still there", () => {
    const onPage2 = from(pagingStart(8, AT, paging(3)), timer(AT + 10_000, list(8)));
    expect(onPage2.state).toMatchObject({ page: 1, pages: 3, turn: 1 });

    const four = pagingAfter(onPage2.state, config(paging(4), list(8), AT + 12_000));
    expect(four.state).toMatchObject({
      page: 1,
      pages: 2,
      turn: 1,
      since: AT + 10_000,
    });

    const eight = pagingAfter(four.state, config(paging(8), list(8), AT + 13_000));
    expect(eight.state).toMatchObject({ page: 0, pages: 1, turn: 1 });
    expect(eight.action).toEqual(NOTHING);
  });
});

describe("the chosen seconds a page", () => {
  it("turns the page after 5 s at 5 s a page", () => {
    const step = pagingStart(8, AT, paging(5, 5_000));
    expect(step.action).toEqual(wait(5_000));
    expect(pagingAfter(step.state, timer(AT + 4_999, list(8))).state).toMatchObject({ page: 0, turn: 0 });
    expect(pagingAfter(step.state, timer(AT + 5_000, list(8))).state).toMatchObject({ page: 1, turn: 1 });
  });

  it("turns the page after 30 s at 30 s a page", () => {
    const step = pagingStart(8, AT, paging(5, 30_000));
    expect(step.action).toEqual(wait(30_000));
    expect(pagingAfter(step.state, timer(AT + 10_000, list(8))).state).toMatchObject({ page: 0 });
  });

  it("fills the active dot over the chosen seconds", () => {
    const { state } = pagingStart(8, AT, paging(5, 20_000));
    expect(pageFill(state, AT + 5_000)).toEqual({ from: 0.25, ms: 15_000 });
  });

  it("times the page on show by the new seconds when they change", () => {
    const { state } = pagingStart(8, AT);

    const shorter = pagingAfter(state, config(paging(5, 5_000), list(8), AT + 4_000));
    expect(shorter.state).toMatchObject({ page: 0, since: AT });
    expect(shorter.action).toEqual(wait(1_000));

    const longer = pagingAfter(state, config(paging(5, 30_000), list(8), AT + 4_000));
    expect(longer.action).toEqual(wait(26_000));
    expect(pageFill(longer.state, AT + 4_000)).toEqual({ from: 4 / 30, ms: 26_000 });
  });

  it("turns the page at once when the new seconds are already over", () => {
    const { state } = pagingStart(8, AT, paging(5, 20_000));

    const step = pagingAfter(state, config(paging(5, 5_000), list(8), AT + 12_000));

    expect(step.action).toEqual(wait(0));
  });
});

describe("won Challenges hidden", () => {
  it("leaves them out of the pages, in the Workspace's order", () => {
    const rows = list(8, "c2", "c5");
    expect(ids(pagedRows(rows, {
      stamp: null,
      queue: [],
      config: paging(5, 10_000, true),
    }))).toEqual(["c1", "c3", "c4", "c6", "c7", "c8"]);
  });

  it("keeps them at the end when they are not hidden", () => {
    const rows = list(4, "c2");
    expect(ids(pagedRows(rows, {
      stamp: null,
      queue: [],
      config: paging(5),
    }))).toEqual(["c1", "c3", "c4", "c2"]);
  });

  it("counts only the open Challenges into pages", () => {
    const rows = list(8, "c1", "c2", "c3");
    const step = pagingStart(pagedRows(rows, {
      stamp: null,
      queue: [],
      config: paging(3, 10_000, true),
    }).length, AT, paging(3, 10_000, true));
    expect(step.state).toMatchObject({ pages: 2 });
  });

  it("plays a new Won's stamp in its slot, then takes its row off the pages", () => {
    const hidden = paging(5, 10_000, true);
    const before = list(6);
    const after = list(6, "c1");
    const start = pagingStart(6, AT, hidden);
    expect(start.state.pages).toBe(2);

    const show = pagingAfter(start.state, wons(["c1"], after, AT + 1_000));
    expect(show.state.stamp).toMatchObject({ id: "c1", phase: "show" });
    expect(ids(pagedRows(after, show.state))).toEqual(ids(before));
    expect(show.state.pages).toBe(2);

    const leave = pagingAfter(show.state, timer(AT + 1_000 + 2_700, after));
    expect(leave.state.stamp).toMatchObject({ id: "c1", phase: "leave" });
    expect(ids(pagedRows(after, leave.state))).toContain("c1");

    const gone = pagingAfter(leave.state, timer(AT + 1_000 + 2_700 + 240, after));
    expect(ids(pagedRows(after, gone.state))).toEqual(["c2", "c3", "c4", "c5", "c6"]);
    expect(gone.state.pages).toBe(1);
  });

  it("flips to the page of the Won's slot among the open Challenges", () => {
    const hidden = paging(3, 10_000, true);
    // c1 and c2 are Won and hidden: the open c3 to c8 page as c3 c4 c5 | c6 c7 c8.
    const start = pagingStart(6, AT, hidden);
    const after = list(8, "c1", "c2", "c7");

    const step = pagingAfter(start.state, wons(["c7"], after, AT + 1_000));

    expect(step.state).toMatchObject({ page: 1, turn: 1 });
    expect(step.state.stamp).toMatchObject({ id: "c7", phase: "flip" });
  });

  it("deals the pages again when they are hidden or shown again", () => {
    const rows = list(6, "c1", "c2");
    const start = pagingStart(6, AT, paging(3));
    expect(start.state.pages).toBe(2);

    const hide = pagingAfter(start.state, config(paging(3, 10_000, true), rows, AT + 1_000));
    expect(hide.state.pages).toBe(2);
    const fewer = pagingAfter(hide.state, {
      kind: "rows",
      rows: list(6, "c1", "c2", "c3"),
      at: AT + 2_000,
    });
    expect(fewer.state.pages).toBe(1);

    const show = pagingAfter(fewer.state, config(paging(3), list(6, "c1", "c2", "c3"), AT + 3_000));
    expect(show.state.pages).toBe(2);
  });
});
