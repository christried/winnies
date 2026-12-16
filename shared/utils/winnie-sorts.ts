import type { WinnieState } from "./winnie-state";

// The Profile's sorts and state chips (#725, spec #165 stories 108 to 116), which the admin panel's list of Winnies
// offers too (spec #808 stories 31 and 32, #833): the Profile sorts the Owner's Winnies in the browser, the admin panel
// asks the server for them.

/** The four sorts, the Profile's default first: Last played and Created, each newest or oldest first. */
export const PROFILE_SORTS = [
  "played-newest",
  "played-oldest",
  "created-newest",
  "created-oldest",
] as const;
/** One of the Profile's sorts. */
export type ProfileSort = (typeof PROFILE_SORTS)[number];

/** The chips' Winnie states, in the chips' order: Given up before Complete (spec #165). */
export const PROFILE_FILTER_STATES = [
  "running",
  "paused",
  "not-started",
  "given-up",
  "complete",
] as const satisfies readonly WinnieState[];
