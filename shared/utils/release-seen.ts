// What's new (GLOSSARY.md, #631, spec #640): the account remembers the version of the newest Release its Owner has seen
// (`user.releaseSeen`), and what they haven't seen follows from it. Pure, so the server's mark and the browser's dialog
// read versions alike, and a node test runs it.

/**
 * The numbers of a version, `1.2.10` as `[1, 2, 10]`.
 * @param version the version as a release file writes it
 * @returns its numbers in order
 */
function versionNumbers(version: string): number[] {
  return version.split(".").map(part => Number.parseInt(part, 10) || 0);
}

/**
 * Compares two versions by number, part by part: `1.10.0` is above `1.9.0`.
 * @param a one version
 * @param b the other
 * @returns above zero when `a` is the newer, below zero when `b` is, zero for the same version
 */
export function compareVersions(a: string, b: string): number {
  const left = versionNumbers(a);
  const right = versionNumbers(b);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0)
      return difference;
  }
  return 0;
}

/** A Release's version as its file writes it: three numbers, `1.6.2`. */
export const RELEASE_VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;

/**
 * The version an account remembers after a mark as seen (the dialog's close, opening the Changelog): marking only
 * raises it, and never above the current version. A version above the current one, as after a rollback, is replaced
 * by the current one.
 * @param stored the version the account remembers, or none
 * @param marked the version marked as seen
 * @param current the version of this build
 * @returns the version the account remembers from now on
 */
export function releaseSeenAfter(stored: string | null, marked: string, current: string): string {
  const raised = stored !== null && compareVersions(stored, marked) > 0
    ? stored
    : marked;
  return compareVersions(raised, current) > 0
    ? current
    : raised;
}

/**
 * The Releases an Owner hasn't seen: every Release above the version their account remembers, newest first. An account
 * that remembers none has seen every Release but the newest (it signed up before 1.6.2), so it gets the newest alone;
 * a version above every Release, as after a rollback, leaves none.
 * @param seen the version the account remembers, or none
 * @param releases the Releases, in any order
 * @returns the unseen ones, newest first
 */
export function unseenReleases<R extends { version: string }>(seen: string | null | undefined, releases: readonly R[]): R[] {
  const newestFirst = releases.toSorted((a, b) => compareVersions(b.version, a.version));
  if (seen === null || seen === undefined)
    return newestFirst.slice(0, 1);
  return newestFirst.filter(release => compareVersions(release.version, seen) > 0);
}
