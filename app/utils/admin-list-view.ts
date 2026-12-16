import type { GameMode } from "../../shared/constants";
import type { AdminPageSize, AdminPaging } from "../../shared/utils/admin-pages";
import type { ProfileSort } from "../../shared/utils/winnie-sorts";
import type { WinnieState } from "../../shared/utils/winnie-state";
import { GAME_MODES } from "../../shared/constants";
import { DEFAULT_ADMIN_PAGE_SIZE, isAdminPageSize } from "../../shared/utils/admin-pages";
import { PROFILE_FILTER_STATES, PROFILE_SORTS } from "../../shared/utils/winnie-sorts";
import { PAGE_KEY, readPage } from "./pages";

// The address of one of the admin panel's lists in pages (spec #808 story 4, #832): the page and its size live in the
// query, `?page=2&size=25`, beside what the list is searched, filtered and sorted by, so a reload or Back keeps the
// Admin's place. The first page and the size of 10 are left out. A change of anything but the page goes back to page 1.

/** Where one of the lists stands, for its page controls. */
export interface AdminPagesState {
  /** The page shown, the first being 1. */
  page: number;
  /** How many pages the list has. */
  pageCount: number;
  /** How many rows a page shows. */
  size: AdminPageSize;
  /** How many rows the whole list has, after its search and filters. */
  total: number;
}

/** The address's key of the page size. */
export const SIZE_KEY = "size";

/** A value of the address's query as the router hands it. */
type QueryValue = string | null | (string | null)[] | undefined;

/**
 * The one text the address gives under a key.
 * @param value what the router hands under the key
 * @returns the text, or undefined when there is none or more than one
 */
export function readQueryText(value: QueryValue): string | undefined {
  const values = typeof value === "string"
    ? [value]
    : (value ?? []);
  return values.length === 1 && typeof values[0] === "string"
    ? values[0]
    : undefined;
}

/**
 * The page size the address names: 10, 25 or 50; anything else is 10.
 * @param value the query's value under `size`
 * @returns the rows a page shows
 */
export function readPageSize(value: QueryValue): AdminPageSize {
  const size = Number(readQueryText(value));
  return isAdminPageSize(size)
    ? size
    : DEFAULT_ADMIN_PAGE_SIZE;
}

/**
 * The page and its size the address names.
 * @param query the address's query
 * @returns the page, the first being 1, and its size
 */
export function readAdminPaging(query: Record<string, QueryValue>): AdminPaging {
  return {
    page: readPage(query[PAGE_KEY]),
    size: readPageSize(query[SIZE_KEY]),
  };
}

/**
 * The address's query for another page or size: the rest of the query as it was, the first page and the size of 10 left
 * out.
 * @param query the address's query now
 * @param paging the page and size to write
 * @param paging.page the page asked for, the first being 1
 * @param paging.size how many rows a page shows
 * @returns the new query
 */
export function adminPagingQuery(query: Record<string, QueryValue>, { page, size }: AdminPaging): Record<string, QueryValue> {
  const { [PAGE_KEY]: _page, [SIZE_KEY]: _size, ...rest } = query;
  return {
    ...rest,
    ...(page === 1
      ? {}
      : {
          [PAGE_KEY]: String(page),
        }),
    ...(size === DEFAULT_ADMIN_PAGE_SIZE
      ? {}
      : {
          [SIZE_KEY]: String(size),
        }),
  };
}

/**
 * The page to show for a page asked for once rows left the page shown: a check or a Review given takes its row out of
 * the list while the page keeps showing it (#832), and the rows after it move up as many places. A later page now starts
 * on the page before it, as at most a page of rows left; an earlier one stays where it was.
 * @param asked the page asked for, the first being 1
 * @param shown the page whose rows the list shows now
 * @param left how many of the rows shown the list no longer has
 * @returns the page holding the first row the page asked for showed before
 */
export function adminPageAfterLeaving(asked: number, shown: number, left: number): number {
  return asked > shown && left > 0
    ? asked - 1
    : asked;
}

/**
 * The address's query for a change of what the list shows, such as its search or a filter: those keys written, one
 * without a value left out, the size kept, and back to page 1.
 * @param query the address's query now
 * @param changes each key's new text, undefined to leave it out
 * @returns the new query
 */
export function adminViewQuery(query: Record<string, QueryValue>, changes: Record<string, string | undefined>): Record<string, QueryValue> {
  const { [PAGE_KEY]: _page, ...rest } = query;
  const next: Record<string, QueryValue> = { ...rest };
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined)
      delete next[key];
    else
      next[key] = value;
  }
  return next;
}

/** How a change goes into the address: as a new history entry, or over the address's entry, as a search being typed. */
export type AddressEntry = "push" | "replace";

/** What one of the lists writes its address through: the router, or a test's. */
export interface AdminAddressRouter {
  /** The address's query as it stands. */
  query: () => Record<string, QueryValue>;
  /**
   * Goes to the query.
   * @returns settles once the navigation has arrived, failed, or given way to another
   */
  navigate: (query: Record<string, QueryValue>, entry: AddressEntry) => Promise<unknown>;
}

/**
 * The writes of one of the lists' address (#832): its page, its size, and what it shows. A navigation of the address
 * arrives a while after it is asked for, a task or more in the built app, so one change can be asked while another is on
 * its way, as the end of the search's typing pause right after a filter is chosen. Each change builds on the address
 * last asked for, the one on its way included, and the router drops that one for the joined one: the last change asked
 * keeps every change before it. The joined one is a new history entry when the one on its way was.
 * @param router what the address is written through
 * @returns writes a change of the address's query, as a new history entry unless told otherwise
 */
export function adminAddressWrites(router: AdminAddressRouter) {
  let onItsWay: { query: Record<string, QueryValue>; entry: AddressEntry } | undefined;
  return function write(change: (query: Record<string, QueryValue>) => Record<string, QueryValue>, entry: AddressEntry = "push") {
    const asked = {
      query: change(onItsWay?.query ?? router.query()),
      entry: onItsWay?.entry === "push"
        ? "push"
        : entry,
    } as const;
    onItsWay = asked;
    void router.navigate(asked.query, asked.entry).finally(() => {
      if (onItsWay === asked)
        onItsWay = undefined;
    });
  };
}

/** The address's key of a list's search, as typed. */
export const SEARCH_KEY = "search";

// The admin panel's Winnies (spec #808 stories 30 to 32, #833): beside the search, the Winnie states whose chips are on
// (`state=running,paused`), the Game Mode and one of the Profile's sorts. All states, both Game Modes and the newest
// created first, as the list was before it had sorts, are left out.
const STATE_KEY = "state";
const MODE_KEY = "mode";
const SORT_KEY = "sort";

/** The sort of the admin panel's Winnies when the address names none: the newest created first. */
export const DEFAULT_ADMIN_WINNIE_SORT: ProfileSort = "created-newest";

/** What the admin panel's list of Winnies shows, besides its page. */
export interface AdminWinniesView {
  /** The search as the address has it; empty for none. */
  search: string;
  /** The Winnie states whose chips are on, in the chips' order; none is All. */
  states: readonly WinnieState[];
  /** The Game Mode listed, or both. */
  mode: GameMode | "all";
  sort: ProfileSort;
}

/**
 * The Winnies' view as the address says it. What it doesn't know falls back: an unknown state is left out, an unknown
 * Game Mode is both, an unknown sort the newest created first.
 * @param query the address's query
 * @returns the search, the states on, the Game Mode and the sort
 */
export function readAdminWinniesView(query: Record<string, QueryValue>): AdminWinniesView {
  const named = new Set((readQueryText(query[STATE_KEY]) ?? "").split(","));
  const mode = readQueryText(query[MODE_KEY]);
  const sort = readQueryText(query[SORT_KEY]);
  return {
    search: readQueryText(query[SEARCH_KEY]) ?? "",
    states: PROFILE_FILTER_STATES.filter(state => named.has(state)),
    mode: (GAME_MODES as readonly string[]).includes(mode ?? "")
      ? mode as GameMode
      : "all",
    sort: (PROFILE_SORTS as readonly string[]).includes(sort ?? "")
      ? sort as ProfileSort
      : DEFAULT_ADMIN_WINNIE_SORT,
  };
}

/**
 * The address's keys for a change of the Winnies' states, Game Mode or sort, for `adminViewQuery`: each part given
 * written, its default left out.
 * @param view the parts that change
 * @returns each key's new text, undefined to leave it out
 */
export function adminWinniesViewChanges(view: Partial<Omit<AdminWinniesView, "search">>): Record<string, string | undefined> {
  const changes: Record<string, string | undefined> = {};
  if (view.states) {
    changes[STATE_KEY] = view.states.length === 0
      ? undefined
      : view.states.join(",");
  }
  if (view.mode) {
    changes[MODE_KEY] = view.mode === "all"
      ? undefined
      : view.mode;
  }
  if (view.sort) {
    changes[SORT_KEY] = view.sort === DEFAULT_ADMIN_WINNIE_SORT
      ? undefined
      : view.sort;
  }
  return changes;
}

/**
 * What the admin API's list of Winnies is asked for, besides the page: the search, the states and the Game Mode when
 * they narrow the list, and the sort.
 * @param view what the address shows of the Winnies
 * @returns the query of `GET /api/admin/winnies`, but its page
 */
export function adminWinniesApiQuery(view: AdminWinniesView): Record<string, string> {
  return {
    text: view.search,
    ...(view.states.length === 0
      ? {}
      : {
          state: view.states.join(","),
        }),
    ...(view.mode === "all"
      ? {}
      : { mode: view.mode }),
    sort: view.sort,
  };
}
