import { MAX_COUNT } from "../../shared/constants";
import { expectedTimeSeconds, splitExpectedTime } from "./admin-expected-time";

// A Time check's row, as an Admin corrects it (spec #808 stories 12 to 17, #839): the time in hours and minutes, the
// Units, and the Variant's Expected time, all saved by Counts.

/** Hours and minutes as a row's fields hold them, each `""` while empty. */
export interface HoursAndMinutes {
  hours: number | "";
  minutes: number | "";
}

/** What Counts saves of a row: the time and Units counted, and the Expected time set, none leaving it as it is. */
export interface TimeCheckCorrection {
  /** The time counted, in seconds. */
  seconds: number;
  /** Its Units. */
  units: number;
  /** The Variant's Expected time set in the row, of one Unit; none leaves it as it is. */
  expectedSeconds?: number;
}

/** The most hours a row's time takes: four digits. */
export const TIME_HOURS_DIGITS = { min: 1, max: 4 };
/** The Units' well: four digits, the most being a Counter's. */
export const UNITS_DIGITS = { min: 1, max: String(MAX_COUNT).length };

/**
 * The time a row counts: the time loaded, to the second, while its hours and minutes are still that time's; else the
 * hours and minutes typed, from 1 minute.
 * @param time the row's hours and minutes
 * @param loaded the time loaded, in seconds
 * @returns the time in seconds, or null when the fields hold no time
 */
export function correctedSeconds(time: HoursAndMinutes, loaded: number): number | null {
  const own = splitExpectedTime(loaded);
  if (time.hours === own.hours && time.minutes === own.minutes)
    return loaded;

  const h = time.hours === ""
    ? 0
    : time.hours;
  const m = time.minutes === ""
    ? 0
    : time.minutes;
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0 || m > 59)
    return null;
  const seconds = (h * 60 + m) * 60;
  return seconds >= 60
    ? seconds
    : null;
}

/**
 * The Units a row counts: a whole number from 1 to a Counter's most.
 * @param units the Units field, `""` while empty
 * @returns the Units, or null when the field holds none
 */
export function correctedUnits(units: number | ""): number | null {
  return units !== "" && Number.isInteger(units) && units >= 1 && units <= MAX_COUNT
    ? units
    : null;
}

/**
 * The Expected time a row sets: none while both fields are empty, which leaves it as it is.
 * @param time the row's Expected time fields
 * @returns the time in seconds; undefined to leave it; null when it is out of range
 */
export function rowExpectedSeconds(time: HoursAndMinutes): number | null | undefined {
  if (time.hours === "" && time.minutes === "")
    return undefined;
  return expectedTimeSeconds(time.hours, time.minutes);
}
