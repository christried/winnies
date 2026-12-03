import { DATE_FORMAT, DATE_LOCALE } from "../../shared/constants";

// The Changelog's releases (#465, spec #456, #190): one content file per release, ordered here and nowhere else. The
// page reads no headings out of the notes; everything a card shows besides the notes comes from the file's front matter.

/** What a release file's front matter holds: its version, its date, and its name from 1.0.0 on. */
export interface ReleaseFile {
  version: string;
  /** The release day as the front matter writes it, `YYYY-MM-DD`; the content store may hand it back with a time. */
  date: string;
  name?: string | null;
}

/** A release's date, for the card's `<time>`. */
export interface ReleaseDate {
  /** The calendar day, `YYYY-MM-DD`, for `datetime`. */
  iso: string;
  /** The day as the app writes dates, `dd.mm.yy`. */
  label: string;
}

/** One release card. */
export interface ChangelogRelease<F extends ReleaseFile = ReleaseFile> {
  version: string;
  /** The release's name, or null for one without (0.9.0). */
  name: string | null;
  date: ReleaseDate;
  /** The newest release, and only that one. */
  latest: boolean;
  /** The file itself, for the content renderer. */
  file: F;
}

const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:T|$)/;

/**
 * A release's date as the card shows it. The day is read from the text, not through a `Date` in the runner's time
 * zone, so a release of 11 September never shows as the 10th west of UTC.
 * @param date the front matter's date, `YYYY-MM-DD`, or the same day with a time
 * @returns the calendar day and its `dd.mm.yy` label
 */
export function releaseDate(date: string): ReleaseDate {
  const day = CALENDAR_DAY.exec(date);
  if (!day)
    throw new Error(`A release's date has to be a calendar day, YYYY-MM-DD: "${date}"`);

  const [, year, month, dayOfMonth] = day;
  const iso = `${year}-${month}-${dayOfMonth}`;
  const label = new Date(`${iso}T00:00:00Z`).toLocaleDateString(DATE_LOCALE, { ...DATE_FORMAT, timeZone: "UTC" });
  return { iso, label };
}

/**
 * The numbers of a version, `1.2.10` as `[1, 2, 10]`.
 * @param version the version as the file writes it
 * @returns its numbers in order
 */
function versionNumbers(version: string): number[] {
  return version.split(".").map(part => Number.parseInt(part, 10) || 0);
}

/**
 * Compares two versions by number, part by part, newest first.
 * @param a one version
 * @param b the other
 * @returns below zero when `a` is newer
 */
function newestFirst(a: string, b: string): number {
  const left = versionNumbers(a);
  const right = versionNumbers(b);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (right[i] ?? 0) - (left[i] ?? 0);
    if (difference !== 0)
      return difference;
  }
  return 0;
}

/**
 * The release cards in the order the page shows them: by version, newest first, the first tagged Latest.
 * @param files the release files, in any order
 * @returns one card each
 */
export function changelogReleases<F extends ReleaseFile>(files: readonly F[]): ChangelogRelease<F>[] {
  return files
    .toSorted((a, b) => newestFirst(a.version, b.version))
    .map((file, index) => ({
      version: file.version,
      name: file.name?.trim() || null,
      date: releaseDate(file.date),
      latest: index === 0,
      file,
    }));
}
