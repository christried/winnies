import type { MessageKey } from "./translate";

// The Landing's section links (#532, spec #518): the nav's four links, the sections' ids, and the addresses a press
// leaves in the address bar. Nothing here knows whether the Landing is at `/` or `/home`: a section's link is a plain
// hash link, and Home is the page's own path.

/** The id of the Landing's `main`, the place Home leads to: the top of the page. */
export const LANDING_TOP = "top";

/** One link of the Landing's nav: the id of the place it leads to and the message key of its label. */
export interface LandingSection {
  anchor: string;
  label: MessageKey;
}

/** The nav's links, in the page's order. Home's place is the top; the others are the sections' ids. */
export const LANDING_SECTIONS: readonly LandingSection[] = [
  { anchor: LANDING_TOP, label: "nav.sections.home" },
  { anchor: "how-it-works", label: "nav.sections.howItWorks" },
  { anchor: "example-run", label: "nav.sections.exampleRun" },
  { anchor: "get-started", label: "nav.sections.getStarted" },
];

/**
 * A link's `href`: a plain hash link for a section, the page's own path for Home, which clears the hash.
 * @param anchor the id the link leads to
 * @param path the page's path, `/` or `/home`
 * @returns the link's `href`
 */
export function sectionHref(anchor: string, path: string): string {
  return anchor === LANDING_TOP
    ? path
    : `#${anchor}`;
}

/**
 * The address a press leaves: the page's own, with the section's hash in place of the one it had, or none for Home.
 * @param location the page's address as it stands
 * @param location.pathname its path
 * @param location.search its query, with its `?`, or empty
 * @param location.hash its hash, which the press replaces
 * @param anchor the id the press leads to
 * @returns the new address, without the origin
 */
export function sectionAddress(location: { pathname: string; search: string; hash: string }, anchor: string): string {
  const page = `${location.pathname}${location.search}`;
  return anchor === LANDING_TOP
    ? page
    : `${page}#${anchor}`;
}
