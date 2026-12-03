import type { PagingEvent, PagingStep } from "./overlay-paging";
import { describe, expect, it } from "vitest";
import { pageFill, pageOf, pagingAfter, pagingStart } from "./overlay-paging";

const AT = Date.parse("2026-03-01T12:00:00Z");

const NOTHING = { kind: "idle" };
const wait = (ms: number) => ({ kind: "wait", ms });
const timer = (at: number): PagingEvent => ({ kind: "timer", at });
const rows = (count: number, at: number): PagingEvent => ({ kind: "rows", count, at });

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

describe("several pages", () => {
  it("cuts eight Challenges into pages of 5 and 3, in the order given", () => {
    const rows = ["a", "b", "c", "d", "e", "f", "g", "h"];
    expect(pageOf(rows, 0)).toEqual(["a", "b", "c", "d", "e"]);
    expect(pageOf(rows, 1)).toEqual(["f", "g", "h"]);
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
