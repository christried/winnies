// The rules of the Overlay's pages (#448, spec #432 "Overlay: paging", #174), with no Nuxt, no browser and no clock in
// it so the node tests drive it: the state and an event in, the next state and what to do next out, in the style of the
// poll's `shared-poll.ts`. `useOverlayPaging` runs the timer around it and holds no rule of its own. The WON! stamp's
// queue and its pause (#449) are events and fields of this same state.

/** Challenges per page (#174 § 1). */
export const PAGE_SIZE = 5;
/** How long a page shows before the card flips to the next, and the active dot fills (#174 § 1, `--dur-page`). */
export const PAGE_MS = 10_000;

/** Where the card's pages stand. */
export interface PagingState {
  /** The page on show, from 0 */
  page: number;
  /** How many pages the Challenges run to; 1 also for none */
  pages: number;
  /** When the page on show began its 10 s, in the clock's milliseconds */
  since: number;
  /**
   * How many flips the card has played. A flip moves `page` and counts up; a page that changes without it (the page count
   * changed under the card) changes in place, with no moment (#174 § 5).
   */
  turn: number;
}

/** What can move the pages on. */
export type PagingEvent
  /** The Workspace's list now has `count` Challenges, at `at`: a poll answered, or a Challenge was added or deleted. */
  = | { kind: "rows"; count: number; at: number }
  /** The wait of the last step's `wait` action is over, at `at`. */
    | { kind: "timer"; at: number };

/** What the composable does after a step: `wait` sends a `timer` event after `ms`; `idle` plans nothing. Each replaces the one before. */
export type PagingAction
  = | { kind: "wait"; ms: number }
    | { kind: "idle" };

/** The outcome of one event. */
export interface PagingStep {
  state: PagingState;
  action: PagingAction;
}

const IDLE: PagingAction = Object.freeze({ kind: "idle" });

/**
 * How many pages a count of Challenges runs to.
 *
 * @param count how many Challenges
 * @returns the pages, at least 1
 */
export function pageCount(count: number): number {
  return Math.max(1, Math.ceil(count / PAGE_SIZE));
}

/**
 * The rows of one page.
 *
 * @param rows every row, in the Workspace's order (running Challenges are not lifted, #174 § 2)
 * @param page the page, from 0
 * @returns its rows, up to `PAGE_SIZE`
 */
export function pageOf<T>(rows: readonly T[], page: number): T[] {
  return rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
}

/**
 * The wait until the page on show is due to flip, or nothing for one page.
 *
 * @param state the state after the event
 * @param at now, in the clock's milliseconds
 * @returns the step
 */
function plan(state: PagingState, at: number): PagingStep {
  return {
    state,
    action: state.pages > 1
      ? {
          kind: "wait",
          ms: Math.max(0, state.since + PAGE_MS - at),
        }
      : IDLE,
  };
}

/**
 * The pages of a card that has just loaded, on page 1.
 *
 * @param count how many Challenges the Winnie has
 * @param at now, in the clock's milliseconds
 * @returns the first step
 */
export function pagingStart(count: number, at: number): PagingStep {
  return plan({
    page: 0,
    pages: pageCount(count),
    since: at,
    turn: 0,
  }, at);
}

/**
 * The pages after one event.
 *
 * @param state the state before
 * @param event what happened
 * @returns the state after (the same object when nothing changed) and what to do next
 */
export function pagingAfter(state: PagingState, event: PagingEvent): PagingStep {
  switch (event.kind) {
    case "timer":
      if (state.pages <= 1 || event.at < state.since + PAGE_MS)
        return plan(state, event.at);
      return plan({
        ...state,
        page: (state.page + 1) % state.pages,
        since: event.at,
        turn: state.turn + 1,
      }, event.at);
    case "rows":
      return plan(withCount(state, pageCount(event.count), event.at), event.at);
  }
}

/**
 * The pages after the page count changed (#174 § 5): the card stays on its page while it still exists and otherwise goes
 * back to page 1, in place. A page that starts to show, or a card that starts to rotate, gets its 10 s from now; a page
 * that stays keeps the 10 s it is in.
 *
 * @param state the state before
 * @param pages the page count now
 * @param at now, in the clock's milliseconds
 * @returns the state after (the same object when the count did not change)
 */
function withCount(state: PagingState, pages: number, at: number): PagingState {
  if (pages === state.pages)
    return state;
  const kept = state.page < pages;
  return {
    ...state,
    pages,
    page: kept
      ? state.page
      : 0,
    since: kept && state.pages > 1
      ? state.since
      : at,
  };
}

/** How the active dot fills: from `from` (0 to 1) to full over `ms`; `ms` 0 holds it at `from`. */
export interface PageFill {
  from: number;
  ms: number;
}

/**
 * The active dot's fill, read at `at`.
 *
 * @param state the pages
 * @param at now, in the clock's milliseconds
 * @returns the fill, or null for one page, which has no dots
 */
export function pageFill(state: PagingState, at: number): PageFill | null {
  if (state.pages <= 1)
    return null;
  const gone = Math.min(PAGE_MS, Math.max(0, at - state.since));
  return { from: gone / PAGE_MS, ms: PAGE_MS - gone };
}
