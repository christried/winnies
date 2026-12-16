import type { ChallengeStatus } from "../../shared/constants";
import { sortChallenges } from "../../shared/utils/sort-challenge";

// The rules of the Overlay's pages (#448, spec #432 "Overlay: paging", #174), with no Nuxt, no browser and no clock in
// it so the node tests drive it: the state and an event in, the next state and what to do next out, in the style of the
// poll's `shared-poll.ts`. `useOverlayPaging` runs the timer around it and holds no rule of its own.
//
// The WON! stamp (#449, B05, #174 § 3, 4 and 7) is part of the same state: a Won waits in `queue` and goes through
// `stamp`'s phases, one Won at a time. While one does, the rotation and the dot's fill are paused, and the row holds the
// slot it had before it was Won (`shownRows`).
//
// The Complete entrance (#450, C03, #174 § 6) is part of it too: the snapshot that shows the first completion makes it
// due, it begins once the last stamp has left, and the rotation stays paused until its banner has landed.
//
// How the pages run is the Owner's (#688, spec #477): the Challenges a page, the seconds a page and whether Won
// Challenges are hidden come in as the state's `config` (`overlay-look/paging.ts` reads them off the Overlay settings),
// and a change of them is an event of its own. A hidden Won still plays its stamp in its slot, then leaves the pages.

/** Challenges per page by default (#174 § 1, spec #477 story 39). */
export const PAGE_SIZE = 5;
/** How long a page shows by default before the card flips to the next, and the active dot fills (#174 § 1, `--dur-page`). */
export const PAGE_MS = 10_000;

/** How the pages run (#688): the Owner's Overlay settings, as the paging reads them. */
export interface PagingConfig {
  /** Challenges a page: the chosen count, or what fits the source when that is fewer */
  size: number;
  /** How long a page shows, in milliseconds */
  ms: number;
  /** Won Challenges leave the pages once their stamp has left; otherwise they stand at the end */
  hideWon: boolean;
}

/** Today's paging, the settings' defaults: five a page, ten seconds a page, the Won Challenges at the end. */
export const DEFAULT_PAGING: Readonly<PagingConfig> = Object.freeze({ size: PAGE_SIZE, ms: PAGE_MS, hideWon: false });

/**
 * How long the card takes to flip to a Won row's page before its stamp: the rows flip out (`--dur-base` and four 70 ms
 * staggers), then the prototype's wait for the new ones (`--dur-land` + 200, OverlayFrame.dc.html `ovWon`).
 */
export const STAMP_FLIP_MS = 1_320;
/**
 * How long the stamp shows before it leaves (`--dur-stamp` + `--dur-cheer`, OverlayFrame.dc.html `ovWon`): it lands at
 * 55% of its 900 ms and "WON · {game}" is then held for 2.2 s (#174 § 3).
 */
export const STAMP_MS = 2_700;
/** How long the stamp takes to leave (`stampOut`, `--dur-base`). The row holds its slot until then. */
export const STAMP_OUT_MS = 240;
/** How long a row's travel to the Won Group takes (R17: `--dur-travel` × 1.3, then `--dur-land`), before the next stamp begins. */
export const STAMP_SETTLE_MS = 1_330;

/**
 * How long the Complete entrance holds the rotation: until its banner has landed (`bannerDrop`, `--dur-land` × 1.5).
 */
export const ENTRANCE_MS = 900;

/** What the pages read of a Challenge: its id and what orders it (`sortChallenges`). */
export interface PagingRow {
  id: string;
  status: ChallengeStatus;
  pinned: boolean;
  position: number;
}

/**
 * Where a Won stands on its way through its stamp:
 * - `settle`: the row of the stamp before it travels to the Won Group; this one's row still looks open.
 * - `flip`: the card flips to this row's page (B04); the row still looks open.
 * - `show`: the stamp shows, the card hops, the row is Won and holds its slot.
 * - `leave`: the stamp leaves; the row still holds its slot.
 */
export type StampPhase = "settle" | "flip" | "show" | "leave";

/** The Won whose stamp is on. */
export interface PagingStamp {
  /** The Won Challenge's id */
  id: string;
  phase: StampPhase;
  /** When the phase is over, in the clock's milliseconds */
  until: number;
}

/**
 * The Complete entrance (C03): `due` waits for the stamps before it, `on` plays until `until`, in the clock's
 * milliseconds.
 */
export type PagingEntrance = { phase: "due" } | { phase: "on"; until: number };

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
  /** The Won on its way through its stamp, or null: while there is one, the rotation is paused. */
  stamp: PagingStamp | null;
  /** The Wons waiting behind it for their own stamp, in the order they play. */
  queue: readonly string[];
  /** When the rotation paused for a stamp, or null while it runs: the dot's fill stands where it was then. */
  paused: number | null;
  /** The Complete entrance, to come or on, or null: while it is on, the rotation stays paused. */
  entrance: PagingEntrance | null;
  /** How the pages run: the Owner's count, seconds and Won Challenges (#688) */
  config: PagingConfig;
}

/** What can move the pages on. */
export type PagingEvent
  /** The Winnie's Challenges now, at `at`: a poll answered, or a Challenge was added or deleted. */
  = | { kind: "rows"; rows: readonly PagingRow[]; at: number }
  /**
   * A snapshot made the Challenges `ids` Won (`compareSnapshots`' `wons`), in Workspace order; `rows` are the Winnie's Challenges in it.
   * After a lost connection it is the first poll's, with every Won made meanwhile. `complete` says the snapshot showed
   * the Winnie's first completion (`compareSnapshots`' `firstCompletion`), which makes the Complete entrance due.
   */
    | { kind: "wons"; ids: readonly string[]; complete?: boolean; rows: readonly PagingRow[]; at: number }
  /** The wait of the last step's `wait` action is over, at `at`; `rows` are the Winnie's Challenges now. */
    | { kind: "timer"; rows: readonly PagingRow[]; at: number }
  /**
   * The Owner changed how the pages run (#688): the pages are dealt again in place, as for a changed count, and the
   * page on show turns by the new seconds, counted from its start.
   */
    | { kind: "config"; config: PagingConfig; rows: readonly PagingRow[]; at: number };

/** What the composable does after a step: `wait` sends a `timer` event after `ms`; `rest` plans nothing. Each replaces the one before. */
export type PagingAction
  = | { kind: "wait"; ms: number }
    | { kind: "rest" };

/** The outcome of one event. */
export interface PagingStep {
  state: PagingState;
  action: PagingAction;
}

const REST: PagingAction = Object.freeze({ kind: "rest" });

/**
 * How many pages a count of Challenges runs to.
 *
 * @param count how many Challenges
 * @param size Challenges a page
 * @returns the pages, at least 1
 */
export function pageCount(count: number, size = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(count / size));
}

/**
 * How many rows each page holds (#504): the rows are dealt evenly, every page the count divided by the pages, rounded
 * down, and the first pages one more until none are left over. At 5 a page 7 page as 4 + 3, 11 as 4 + 4 + 3.
 *
 * @param count how many Challenges
 * @param size Challenges a page
 * @returns the rows of each page, in page order; `[0]` for none
 */
export function pageSizes(count: number, size = PAGE_SIZE): number[] {
  const pages = pageCount(count, size);
  const base = Math.floor(count / pages);
  const extra = count % pages;
  return Array.from({ length: pages }, (_, page) => base + (page < extra
    ? 1
    : 0));
}

/**
 * How many rows the card is as tall as, on every page: those of its fullest page, the first (#504).
 *
 * @param count how many Challenges
 * @param size Challenges a page
 * @returns the rows of the fullest page
 */
export function pageRowCount(count: number, size = PAGE_SIZE): number {
  return pageSizes(count, size)[0]!;
}

/**
 * Where a page's rows begin among all of them.
 *
 * @param count how many Challenges
 * @param page the page, from 0
 * @param size Challenges a page
 * @returns the index of its first row
 */
function pageStart(count: number, page: number, size: number): number {
  return pageSizes(count, size).slice(0, page).reduce((sum, rows) => sum + rows, 0);
}

/**
 * The rows of one page, dealt evenly (`pageSizes`).
 *
 * @param rows every row on the pages, in the Workspace's order (running Challenges are not lifted, #174 § 2)
 * @param page the page, from 0
 * @param size Challenges a page
 * @returns its rows, up to `size`
 */
export function pageOf<T>(rows: readonly T[], page: number, size = PAGE_SIZE): T[] {
  const start = pageStart(rows.length, page, size);
  return rows.slice(start, start + (pageSizes(rows.length, size)[page] ?? 0));
}

/**
 * The page a row is on.
 *
 * @param count how many Challenges
 * @param index the row's place among them, from 0
 * @param size Challenges a page
 * @returns its page, from 0
 */
function pageAt(count: number, index: number, size: number): number {
  let end = 0;
  return pageSizes(count, size).findIndex((rows) => {
    end += rows;
    return index < end;
  });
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
    action: state.stamp
      ? {
          kind: "wait",
          ms: Math.max(0, state.stamp.until - at),
        }
      : state.entrance?.phase === "on"
        ? {
            kind: "wait",
            ms: Math.max(0, state.entrance.until - at),
          }
        : state.pages > 1
          ? {
              kind: "wait",
              ms: Math.max(0, state.since + state.config.ms - at),
            }
          : REST,
  };
}

/**
 * The pages of a card that has just loaded, on page 1. No stamp waits: what is Won in the first snapshot was Won
 * before the card looked (#174, spec #432 story 96).
 *
 * @param count how many Challenges are on the pages (`pagedRows`): with the Won ones hidden, the open ones
 * @param at now, in the clock's milliseconds
 * @param config how the pages run; today's by default
 * @returns the first step
 */
export function pagingStart(count: number, at: number, config: PagingConfig = DEFAULT_PAGING): PagingStep {
  return plan({
    page: 0,
    pages: pageCount(count, config.size),
    since: at,
    turn: 0,
    stamp: null,
    queue: [],
    paused: null,
    entrance: null,
    config,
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
      if (state.stamp)
        return plan(recountHidden(stampAfter(state, state.stamp, event.rows, event.at), event.rows, event.at), event.at);
      if (state.entrance?.phase === "on") {
        // The banner has landed: the Wons that came meanwhile play, or the rotation runs again.
        return plan(event.at < state.entrance.until
          ? state
          : recountHidden(nextStamp({ ...state, entrance: null }, event.rows, event.at, false), event.rows, event.at), event.at);
      }
      if (state.pages <= 1 || event.at < state.since + state.config.ms)
        return plan(state, event.at);
      return plan({
        ...state,
        page: (state.page + 1) % state.pages,
        since: event.at,
        turn: state.turn + 1,
      }, event.at);
    case "rows":
      return plan(recount(state, event.rows, event.at), event.at);
    case "config":
      return plan(recount({ ...state, config: event.config }, event.rows, event.at), event.at);
    case "wons": {
      const waiting = new Set([...state.queue, state.stamp?.id]);
      const ids = event.ids.filter(id => !waiting.has(id));
      const entrance = event.complete && !state.entrance
        ? { phase: "due" as const }
        : state.entrance;
      // Counted with the new Wons in the queue: a hidden Won keeps its slot until its stamp has left.
      if (ids.length === 0 && entrance === state.entrance)
        return plan(recount(state, event.rows, event.at), event.at);
      const queued = recount({
        ...state,
        entrance,
        queue: [
          ...state.queue,
          ...ids,
        ],
      }, event.rows, event.at);
      // A Won during a stamp or the entrance waits behind it (#174 § 4); otherwise the first one's moment begins.
      return plan(queued.stamp || queued.entrance?.phase === "on"
        ? queued
        : nextStamp(queued, event.rows, event.at, false), event.at);
    }
  }
}

/**
 * Whether a Challenge is Won in the Winnie's Challenges now: a waiting Won that was taken back or deleted gets no stamp.
 *
 * @param rows the Winnie's Challenges
 * @param id the Challenge
 * @returns true while it is there and Won
 */
function isWon(rows: readonly PagingRow[], id: string): boolean {
  return rows.some(row => row.id === id && row.status === "won");
}

/**
 * The state once a stamp's phase is over.
 *
 * @param state the state before
 * @param stamp its stamp
 * @param rows the Winnie's Challenges now
 * @param at now, in the clock's milliseconds
 * @returns the state after (the same object while the phase still runs)
 */
function stampAfter(state: PagingState, stamp: PagingStamp, rows: readonly PagingRow[], at: number): PagingState {
  if (at < stamp.until)
    return state;
  switch (stamp.phase) {
    case "settle":
      // The row before has landed: this Won's own moment begins, unless it was taken back meanwhile.
      return nextStamp({
        ...state,
        stamp: null,
        queue: [stamp.id, ...state.queue],
      }, rows, at, false);
    case "flip":
      return {
        ...state,
        stamp: { id: stamp.id, phase: "show", until: at + STAMP_MS },
      };
    case "show":
      return {
        ...state,
        stamp: { id: stamp.id, phase: "leave", until: at + STAMP_OUT_MS },
      };
    case "leave":
      // The stamp has left: its row is let go to the Won Group, and the next Won waits out that travel.
      return nextStamp({ ...state, stamp: null }, rows, at, true);
  }
}

/**
 * Takes the next waiting Won that is still Won and begins its moment; with none left, the rotation runs again.
 *
 * @param state the state, with no stamp on
 * @param rows the Winnie's Challenges now
 * @param at now, in the clock's milliseconds
 * @param settle whether a row was just let go: the next Won first waits out its travel
 * @returns the state after
 */
function nextStamp(state: PagingState, rows: readonly PagingRow[], at: number, settle: boolean): PagingState {
  const [id, ...queue] = state.queue.filter(waiting => isWon(rows, waiting));
  if (id === undefined) {
    // The last stamp has left. When the Winnie was seen completing for the first time, the Complete entrance begins
    // and holds the rotation on until its banner has landed (#174 § 6).
    if (state.entrance?.phase === "due") {
      return {
        ...state,
        queue: [],
        stamp: null,
        paused: state.paused ?? at,
        entrance: { phase: "on", until: at + ENTRANCE_MS },
      };
    }
    // Otherwise the card stays on its page and the 10 s start from zero (#174 § 3).
    return {
      ...state,
      queue: [],
      stamp: null,
      paused: null,
      since: at,
    };
  }
  const paused = state.paused ?? at;
  if (settle) {
    return {
      ...state,
      queue,
      paused,
      stamp: { id, phase: "settle", until: at + STAMP_SETTLE_MS },
    };
  }

  // The row's page is the one of the slot it holds, not of its place in the Won Group.
  const held = {
    ...state,
    queue,
    stamp: { id, phase: "flip" as const, until: at + STAMP_FLIP_MS },
  };
  const paged = pagedRows(rows, held);
  const page = pageAt(paged.length, paged.findIndex(row => row.id === id), state.config.size);
  if (page !== state.page) {
    // The flip raises `turn`; the new page's dot waits empty.
    return {
      ...held,
      page,
      turn: state.turn + 1,
      since: at,
      paused: at,
    };
  }
  return {
    ...state,
    queue,
    paused,
    stamp: { id, phase: "show", until: at + STAMP_MS },
  };
}

/**
 * The Challenges as the card shows them, in the Workspace's order, every page. A Won that waits for its stamp, or whose
 * card is still flipping to it, is shown open as it was; the Won under its stamp is shown Won, in the slot it had while
 * open, and goes down to the Won Group when the stamp has left (R17 on the Overlay). An un-win has no hold: its row is
 * back among the open ones at once (#174 § 7).
 *
 * @param rows the Winnie's Challenges
 * @param state the pages
 * @returns the Challenges in the order on show; a held-back one is a copy with its status open
 */
export function shownRows<T extends PagingRow>(rows: readonly T[], state: Pick<PagingState, "stamp" | "queue">): T[] {
  const { stamp, queue } = state;
  if (!stamp && queue.length === 0)
    return sortChallenges([...rows]);
  const waiting = new Set(queue);
  if (stamp && (stamp.phase === "settle" || stamp.phase === "flip"))
    waiting.add(stamp.id);
  const open = (row: T): T => ({ ...row, status: "todo" });
  return sortChallenges(rows.map(row => ({
    row,
    pinned: row.pinned,
    position: row.position,
    status: (waiting.has(row.id) || row.id === stamp?.id) && row.status === "won"
      ? "todo" as const
      : row.status,
  }))).map(({ row }) => waiting.has(row.id) && row.status === "won"
    ? open(row)
    : row);
}

/**
 * The Challenges on the pages, in the order on show (`shownRows`): every one, or with the Won Challenges hidden (#688)
 * the open ones, and a Won whose stamp is to come or on, which holds its slot until the stamp has left.
 *
 * @param rows the Winnie's Challenges
 * @param state the pages
 * @returns the Challenges the pages are dealt from
 */
export function pagedRows<T extends PagingRow>(rows: readonly T[], state: Pick<PagingState, "stamp" | "queue" | "config">): T[] {
  const shown = shownRows(rows, state);
  if (!state.config.hideWon)
    return shown;
  const stamped = state.stamp && (state.stamp.phase === "show" || state.stamp.phase === "leave")
    ? state.stamp.id
    : null;
  return shown.filter(row => row.status !== "won" || row.id === stamped);
}

/**
 * The pages dealt again from the Challenges on them now (`withCount`).
 *
 * @param state the state before
 * @param rows the Winnie's Challenges
 * @param at now, in the clock's milliseconds
 * @returns the state after (the same object when the count did not change)
 */
function recount(state: PagingState, rows: readonly PagingRow[], at: number): PagingState {
  return withCount(state, pageCount(pagedRows(rows, state).length, state.config.size), at);
}

/**
 * The pages dealt again after a stamp's phase or the entrance ended, which takes a hidden Won off the pages. Won
 * Challenges at the end stay on them, so their count does not change.
 *
 * @param state the state after the timer
 * @param rows the Winnie's Challenges
 * @param at now, in the clock's milliseconds
 * @returns the state after
 */
function recountHidden(state: PagingState, rows: readonly PagingRow[], at: number): PagingState {
  return state.config.hideWon
    ? recount(state, rows, at)
    : state;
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
 * The active dot's fill, read at `at`. While a stamp pauses the rotation it stands where it was.
 *
 * @param state the pages
 * @param at now, in the clock's milliseconds
 * @returns the fill, or null for one page, which has no dots
 */
export function pageFill(state: PagingState, at: number): PageFill | null {
  if (state.pages <= 1)
    return null;
  const { ms } = state.config;
  const gone = Math.min(ms, Math.max(0, (state.paused ?? at) - state.since));
  return {
    from: gone / ms,
    ms: state.paused === null
      ? ms - gone
      : 0,
  };
}
