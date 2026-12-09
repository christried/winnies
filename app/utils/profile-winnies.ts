import type { Language } from "../../shared/constants";
import type { WinnieState } from "../../shared/utils/winnie-state";
import type { Translate } from "./translate";
import type { PickerWinnie } from "./winnie-picker";
import { DATE_FORMAT, DATE_LOCALES } from "../../shared/constants";
import { winnieState } from "../../shared/utils/winnie-state";
import { pickerLine } from "./winnie-picker";

// The Profile's list of the Owner's Winnies (#612, spec #602): its order and its dates.

/** A Winnie as the Profile shows it: what the Owner's list (`GET /api/winnies`) sends, with its Challenge counts. */
export interface ProfileWinnie {
  id: string;
  name: string;
  createdAt: string;
  lastPlayedAt: string | null;
  totalAccumulatedSeconds: number;
  totalRunningSince: string | null;
  /** When it was given up: null unless it is Given up (spec #165). */
  givenUpAt: string | null;
  /** How many of its Challenges are Won. */
  wonCount: number;
  /** How many Challenges it has. */
  challengeCount: number;
}

/** What the Profile's order reads of a Winnie: when it was made, when it was Last played and whether it runs. */
export type ProfileOrderWinnie = PickerWinnie;

/**
 * When a Winnie was Last played, for the order: a Running one counts as played now (`GLOSSARY.md`), so it comes before
 * every stopped one; else its Last played; never played is none.
 * @param winnie one of the listed Winnies
 * @returns a rank, higher is newer: Infinity while it runs, its Last played in ms, or null
 */
function playedRank(winnie: ProfileOrderWinnie): number | null {
  if (winnie.lastPlayedAt === null)
    return null;
  return winnie.totalRunningSince === null
    ? Date.parse(winnie.lastPlayedAt)
    : Number.POSITIVE_INFINITY;
}

/**
 * The Profile's order of the Owner's Winnies (spec #602, story 50): Last played, newest first, a Running Winnie first of
 * all; then the never-played ones, newest created first. Two Running Winnies go by when each was last started.
 * @param winnies the Owner's Winnies, in any order; not changed
 * @returns a sorted copy
 */
export function profileOrder<T extends ProfileOrderWinnie>(winnies: readonly T[]): T[] {
  return [
    ...winnies,
  ].sort((a, b) => {
    const playedA = playedRank(a);
    const playedB = playedRank(b);
    if (playedA !== null && playedB !== null) {
      return playedB - playedA || Date.parse(b.lastPlayedAt!) - Date.parse(a.lastPlayedAt!);
    }
    if (playedA !== null)
      return -1;
    if (playedB !== null)
      return 1;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

/** A Winnie's two dates on the Profile, as sentences. */
export interface ProfileDates {
  /** "Created 05/12/26". */
  created: string;
  /** "Last played 05/12/26", or "Never played". */
  played: string;
}

/**
 * A Winnie's dates on the Profile (#612): the day it was created, and the day it was Last played, which is today while
 * its Total Timer runs (as the picker's line, `pickerLine`).
 * @param t the reader's translate function
 * @param language the reader's language, which writes the dates
 * @param winnie the Winnie, as the Owner's list has it
 * @param now the current time, the surface clock's
 * @param timeZone the time zone whose day is written; the reader's own unless given
 * @returns both sentences
 */
export function profileDates(t: Translate, language: Language, winnie: ProfileOrderWinnie, now: Date, timeZone?: string): ProfileDates {
  const day = (date: Date) => date.toLocaleDateString(DATE_LOCALES[language], { ...DATE_FORMAT, timeZone });
  const line = pickerLine(winnie, now);
  return {
    created: t("profile.winnies.created", {
      date: day(new Date(winnie.createdAt)),
    }),
    played: line.line === "played"
      ? t("profile.winnies.played", {
          date: day(line.date),
        })
      : t("profile.winnies.neverPlayed"),
  };
}

/**
 * A listed Winnie's Winnie state, read off its counts, its Total Timer and when it was given up, as `winnieState` reads a
 * whole Winnie: Complete when it has Challenges and every one is Won.
 * @param winnie the Winnie, as the Owner's list has it
 * @returns its Winnie state
 */
export function profileWinnieState(winnie: ProfileWinnie): WinnieState {
  return winnieState({
    totalAccumulatedSeconds: winnie.totalAccumulatedSeconds,
    totalRunningSince: winnie.totalRunningSince,
    givenUpAt: winnie.givenUpAt,
    challenges: Array.from({ length: winnie.challengeCount }, (_, i) => ({
      status: i < winnie.wonCount
        ? "won" as const
        : "todo" as const,
    })),
  });
}
