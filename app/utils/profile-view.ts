import type { WinnieState } from "../../shared/utils/winnie-state";
import type { ProfileOrderWinnie, ProfileWinnie } from "./profile-winnies";
import { PAGE_KEY, readPage } from "./pages";
import { profileOrder, profileWinnieState } from "./profile-winnies";

// How the Profile shows the Owner's Winnies (#725, spec #165 stories 108 to 116): one of four sorts and the chips of the
// Winnie states that are on, and the page (#824). The choice lives in the address only, `?sort=…&state=…&page=…`, and
// nothing stores it.

/** The four sorts, the default first: Last played and Created, each newest or oldest first. */
export const PROFILE_SORTS = [
  "played-newest",
  "played-oldest",
  "created-newest",
  "created-oldest",
] as const;
/** One of the Profile's sorts. */
export type ProfileSort = (typeof PROFILE_SORTS)[number];
/** Today's order, which an address without a sort shows. */
export const DEFAULT_PROFILE_SORT: ProfileSort = "played-newest";

/** The chips' Winnie states, in the chips' order: Given up before Complete (spec #165). */
export const PROFILE_FILTER_STATES = [
  "running",
  "paused",
  "not-started",
  "given-up",
  "complete",
] as const satisfies readonly WinnieState[];

/** What the Profile shows: its sort, the Winnie states whose chips are on (none on is All) and its page. */
export interface ProfileView {
  sort: ProfileSort;
  /** In the chips' order, each once. */
  states: readonly WinnieState[];
  /** The page of the Winnies the sort and the chips let through, the first being 1 (#824). */
  page: number;
}

/** How many rows of Winnies a page of the Profile shows (#824, spec #806 story 23). */
const PROFILE_ROWS_PER_PAGE = 4;

/**
 * How many Winnies a page of the Profile shows: four rows of the grid's columns, 12 at three, 8 at two, 4 at one.
 * @param columns how many columns the grid lays out now
 * @returns how many Winnies a page shows
 */
export function profilePageSize(columns: number): number {
  return PROFILE_ROWS_PER_PAGE * Math.max(1, columns);
}

/** The address's two keys. */
const SORT_KEY = "sort";
const STATE_KEY = "state";

/**
 * When a Winnie was Last played, for the oldest-first order: a Running Winnie counts as played now (`GLOSSARY.md`).
 * @param winnie a played Winnie
 * @returns a rank, higher is newer
 */
function playedRank(winnie: ProfileOrderWinnie): number {
  return winnie.totalRunningSince === null
    ? Date.parse(winnie.lastPlayedAt!)
    : Number.POSITIVE_INFINITY;
}

/**
 * The Owner's Winnies in one of the Profile's sorts. Under both Last played sorts the never played ones come last,
 * newest created first; the newest-first one is today's order (`profileOrder`).
 * @param winnies the Owner's Winnies, in any order; not changed
 * @param sort which of the four
 * @returns a sorted copy
 */
export function sortProfileWinnies<T extends ProfileOrderWinnie>(winnies: readonly T[], sort: ProfileSort): T[] {
  switch (sort) {
    case "played-newest":
      return profileOrder(winnies);
    case "played-oldest": {
      const played = winnies.filter(w => w.lastPlayedAt !== null);
      const never = winnies.filter(w => w.lastPlayedAt === null);
      return [
        ...played.sort((a, b) => playedRank(a) - playedRank(b) || Date.parse(a.lastPlayedAt!) - Date.parse(b.lastPlayedAt!)),
        ...profileOrder(never),
      ];
    }
    case "created-newest":
      return [...winnies].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    case "created-oldest":
      return [...winnies].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }
}

/**
 * The Winnies the chips let through: every one with no chip on, else those in any state that is on.
 * @param winnies the Winnies, in the order they show; not changed
 * @param states the states whose chips are on
 * @returns the ones that show, in the same order
 */
export function filterProfileWinnies<T extends ProfileWinnie>(winnies: readonly T[], states: readonly WinnieState[]): T[] {
  if (states.length === 0)
    return [...winnies];
  return winnies.filter(w => states.includes(profileWinnieState(w)));
}

/**
 * A press on a state's chip: on turns off, off turns on. Turning the last one off leaves none on, which is All.
 * @param states the states on now
 * @param state the chip pressed
 * @returns the states on after it, in the chips' order
 */
export function toggleProfileState(states: readonly WinnieState[], state: WinnieState): WinnieState[] {
  const on = new Set(states);
  if (on.has(state))
    on.delete(state);
  else
    on.add(state);
  return PROFILE_FILTER_STATES.filter(s => on.has(s));
}

/** A value of the address's query as the router hands it. */
type QueryValue = string | null | (string | null)[] | undefined;

/**
 * The query's strings under a key, whether it came once or several times.
 * @param value the query's value
 * @returns its strings
 */
function strings(value: QueryValue): string[] {
  if (value === null || value === undefined)
    return [];
  return (typeof value === "string"
    ? [value]
    : value).filter((v): v is string => typeof v === "string");
}

/**
 * The Profile's view as the address says it. What it doesn't know falls back: an unknown sort to the default, an
 * unknown state is left out.
 * @param query the address's query
 * @returns the sort and the states on
 */
export function readProfileView(query: Record<string, QueryValue>): ProfileView {
  const sorts = strings(query[SORT_KEY]);
  const sort = sorts.length === 1 && (PROFILE_SORTS as readonly string[]).includes(sorts[0]!)
    ? sorts[0] as ProfileSort
    : DEFAULT_PROFILE_SORT;
  const named = new Set(strings(query[STATE_KEY]).flatMap(v => v.split(",")));
  return {
    sort,
    states: PROFILE_FILTER_STATES.filter(s => named.has(s)),
    page: readPage(query[PAGE_KEY]),
  };
}

/**
 * The address's query for a view: the rest of the query as it was, the sort, the states and the page written, the
 * default sort, no state and the first page left out.
 * @param query the address's query now
 * @param view the view to write
 * @returns the new query
 */
export function profileViewQuery<Q extends Record<string, QueryValue>>(query: Q, view: ProfileView): Record<string, QueryValue> {
  const { [SORT_KEY]: _sort, [STATE_KEY]: _state, [PAGE_KEY]: _page, ...rest } = query;
  return {
    ...rest,
    ...(view.sort === DEFAULT_PROFILE_SORT
      ? {}
      : { [SORT_KEY]: view.sort }),
    ...(view.states.length === 0
      ? {}
      : {
          [STATE_KEY]: view.states.join(","),
        }),
    ...(view.page === 1
      ? {}
      : {
          [PAGE_KEY]: String(view.page),
        }),
  };
}
