import type { Language } from "../../shared/constants";
import type { Translate } from "./translate";
import { DATE_FORMAT, DATE_LOCALES } from "../../shared/constants";

// The Changelog's releases (#465, spec #456, #190): one content file per release, ordered here and nowhere else. The
// page reads no headings out of the notes; everything a card shows besides the notes comes from the file's front matter.

/** What a release file's front matter holds: its version, its date, and its name (0.9.0 has had one since 1.2.1). */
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
}

/** One release card. */
export interface ChangelogRelease<F extends ReleaseFile = ReleaseFile> {
  version: string;
  /** The release's name, or null for one without. */
  name: string | null;
  date: ReleaseDate;
  /** The newest release, and only that one. */
  latest: boolean;
  /** The file itself, for the content renderer. */
  file: F;
}

const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:T|$)/;

/**
 * A release's calendar day. The day is read from the text, not through a `Date` in the runner's time zone, so a release
 * of 11 September never shows as the 10th west of UTC.
 * @param date the front matter's date, `YYYY-MM-DD`, or the same day with a time
 * @returns the calendar day, `YYYY-MM-DD`
 */
export function releaseDate(date: string): ReleaseDate {
  const day = CALENDAR_DAY.exec(date);
  if (!day)
    throw new Error(`A release's date has to be a calendar day, YYYY-MM-DD: "${date}"`);

  const [, year, month, dayOfMonth] = day;
  return { iso: `${year}-${month}-${dayOfMonth}` };
}

/**
 * A release's date as the card and the rail show it, in the form of the page's language: `11.09.26` in German,
 * `11/09/26` in English, which is British English's order (spec #483: formatting follows the language; `DATE_LOCALES`).
 * @param date the release, from `changelogReleases`
 * @param language the page's language
 * @returns the day, two digits each, in the language's order and separator
 */
export function releaseDateLabel(date: ReleaseDate, language: Language): string {
  return new Date(`${date.iso}T00:00:00Z`).toLocaleDateString(DATE_LOCALES[language], { ...DATE_FORMAT, timeZone: "UTC" });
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

/** One entry of the Changelog's rail (#466, frame CL-a's `<aside>`): a release on three lines, version, name and date (#571). */
export interface RailEntry {
  /** The id of the section it leads to: the version, or `whats-next`. */
  anchor: string;
  /** The version, or What's next?'s title, in the page's language. */
  label: string;
  /** The second line: the release's name, null for one without, or "Coming up", in the page's language. */
  sub: string | null;
  /** The third line: the release's date in the page's language, or null on What's next?. */
  date: string | null;
  /** The disc's icon: `new_releases` on Latest, `sell` on an older release, `explore` on What's next?. */
  icon: "explore" | "new_releases" | "sell";
  /** What the entry is, for its disc's colour. */
  kind: "next" | "latest" | "release";
}

/** The anchor of What's next?'s card. */
export const WHATS_NEXT_ANCHOR = "whats-next";

/**
 * The anchors of the page's sections in its order: What's next? first when the page has it, then the releases.
 * @param releases the releases, from `changelogReleases`
 * @param whatsNext the page has a What's next? card
 * @returns one anchor per section
 */
export function railAnchors(releases: readonly ChangelogRelease[], whatsNext: boolean): string[] {
  const anchors = releases.map(release => release.version);
  return whatsNext
    ? [WHATS_NEXT_ANCHOR, ...anchors]
    : anchors;
}

/**
 * The rail's entries in the page's order: What's next? first when the page has it, then the releases.
 * @param releases the releases, from `changelogReleases`
 * @param whatsNext the page has a What's next? card
 * @param t the page's translate function
 * @param language the page's language, for the dates
 * @returns one entry per section
 */
export function railEntries(releases: readonly ChangelogRelease[], whatsNext: boolean, t: Translate, language: Language): RailEntry[] {
  const entries: RailEntry[] = releases.map(release => ({
    anchor: release.version,
    label: release.version,
    sub: release.name,
    date: releaseDateLabel(release.date, language),
    icon: release.latest
      ? "new_releases"
      : "sell",
    kind: release.latest
      ? "latest"
      : "release",
  }));
  return whatsNext
    ? [
        {
          anchor: WHATS_NEXT_ANCHOR,
          label: t("changelog.whatsNext.title"),
          sub: t("changelog.rail.comingUp"),
          date: null,
          icon: "explore",
          kind: "next",
        },
        ...entries,
      ]
    : entries;
}

/**
 * The section the reader is in, for the rail's current mark: the last one whose top has passed the reading line, the
 * first while none has, and the last once the page cannot scroll further, where a short last section never reaches
 * the line.
 * @param tops each section's top against the viewport, in the page's order
 * @param line the reading line's distance from the viewport's top
 * @param atEnd the page is scrolled to its end
 * @returns the section's index, or -1 without sections
 */
export function currentSection(tops: readonly number[], line: number, atEnd: boolean): number {
  if (!tops.length)
    return -1;
  if (atEnd)
    return tops.length - 1;
  return Math.max(0, tops.findLastIndex(top => top <= line));
}

/** What the rail's list keeps free above and below the entry it scrolls into view: its padding, for the lift and the lip. */
const LIST_ROOM = 8;

/**
 * Where the Changelog rail's list of releases scrolls to show the entry marked current (#607): nowhere while the entry
 * is whole in the list's view, else just far enough for it and the room around it, its top first where it is taller
 * than the view. The list's own scroll, so the page never moves for it.
 * @param list the list and its entry, in px
 * @param list.scrollTop how far the list is scrolled now
 * @param list.height the height of the list's view
 * @param list.entryTop the entry's top in the list's content
 * @param list.entryHeight how tall the entry is
 * @returns the list's new `scrollTop`
 */
export function listScrollFor(list: { scrollTop: number; height: number; entryTop: number; entryHeight: number }): number {
  const above = list.entryTop - LIST_ROOM;
  const below = list.entryTop + list.entryHeight + LIST_ROOM - list.height;
  if (above < list.scrollTop)
    return Math.max(0, above);
  if (below > list.scrollTop)
    return Math.max(0, Math.min(above, below));
  return list.scrollTop;
}
