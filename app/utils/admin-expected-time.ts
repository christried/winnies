import { MAX_EXPECTED_SECONDS, MIN_EXPECTED_SECONDS } from "../../shared/constants";

// An Admin's Expected time of a Win Condition, set in hours and minutes on the Game's page (spec #654, #706).

/** What an Expected time is set on: a Win Condition, by the words that name it, with the time an Admin set now. */
export interface ExpectedTimeTarget {
  id: string;
  /** The Game's and the Win Condition's name, for the dialog's title. */
  name: string;
  /** The Admin's time in seconds now, none when it is not set. */
  seconds: number | null;
}

/** The most hours: 999. */
export const MAX_HOURS = Math.floor(MAX_EXPECTED_SECONDS / 3600);
/** The hours' well: two digits wide, growing to the most hours'. */
export const HOURS_DIGITS = { min: 2, max: String(MAX_HOURS).length };
/** The minutes' well: two digits, the most being 59. */
export const MINUTES_DIGITS = { min: 2, max: 2 };

/**
 * A time in hours and minutes, as the dialog's fields hold it.
 * @param seconds a time in whole minutes
 * @returns the hours, and the minutes within the hour
 */
export function splitExpectedTime(seconds: number): { hours: number; minutes: number } {
  const minutes = Math.floor(seconds / 60);
  return {
    hours: Math.floor(minutes / 60),
    minutes: minutes % 60,
  };
}

/**
 * The seconds an Admin's hours and minutes make, when they are a time the server takes: whole minutes from 1 minute to
 * 999 hours, the minutes within an hour. An empty field counts as none.
 * @param hours the hours field, `""` while empty
 * @param minutes the minutes field, `""` while empty
 * @returns the time in seconds, or null when it is out of range
 */
export function expectedTimeSeconds(hours: number | "", minutes: number | ""): number | null {
  const h = hours === ""
    ? 0
    : hours;
  const m = minutes === ""
    ? 0
    : minutes;
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0 || m > 59)
    return null;
  const seconds = (h * 60 + m) * 60;
  return seconds >= MIN_EXPECTED_SECONDS && seconds <= MAX_EXPECTED_SECONDS
    ? seconds
    : null;
}
