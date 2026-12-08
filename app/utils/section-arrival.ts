// Arriving at an address with a section (#639, spec #629): the Landing's `#how-it-works`, a release on the Changelog.
// Whether from outside or from within the app, the page shows at its top first and then glides to the section once it
// has laid out, so the reader sees where on the page they are; under Reduce motion it jumps straight there. The
// router's scroll (`app/router.options.ts`) asks here what to do.
import { SECTION_ARRIVAL_KEY } from "#shared/utils/section-arrival";

/** One end of a move: a page's path and its hash, with its `#`, or empty. */
export interface Address {
  path: string;
  hash: string;
}

/** What the page's scroll does on a move. */
export type ArrivalScroll
  /** Stays where it is. */
  = | { to: "stay" }
  /** Goes back to where the reader was on this entry before: Back and Forward. */
    | { to: "saved" }
  /** Goes to the page's top, at once. */
    | { to: "top" }
  /** Goes to the section of the address's hash, from the page's top first where `fromTop` says so. */
    | { to: "section"; fromTop: boolean; behavior: "smooth" | "instant" };

/**
 * What the scroll does on a move.
 * @param to where the move goes
 * @param from where it comes from; null for the page load
 * @param opts what else counts
 * @param opts.saved the entry has a place to go back to (Back and Forward)
 * @param opts.reduced Reduce motion is on, the Preference's or the device's
 * @returns where the page goes, and how
 */
export function arrivalScroll(to: Address, from: Address | null, { saved, reduced }: { saved: boolean; reduced: boolean }): ArrivalScroll {
  const behavior = reduced
    ? "instant"
    : "smooth";
  // The page is there already: a section of it glides from where the page is, and leaving the section for the bare
  // address goes back up.
  if (from && samePage(to, from)) {
    if (to.hash)
      return { to: "section", fromTop: false, behavior };
    if (from.hash) {
      return {
        to: saved ? "saved" : "top",
      };
    }
    return { to: "stay" };
  }
  // Back and Forward keep the place the reader left.
  if (saved)
    return { to: "saved" };
  if (!to.hash)
    return { to: "top" };
  // The page load with a section still in its address: the browser has put the page there already, which only happens
  // where the arrival does not glide (`SECTION_ARRIVAL_SCRIPT`).
  if (!from)
    return { to: "section", fromTop: false, behavior: "instant" };
  return { to: "section", fromTop: !reduced, behavior };
}

/**
 * Whether two addresses are the same page, a trailing slash aside.
 * @param a one address
 * @param b the other
 * @returns true for the same page
 */
function samePage(a: Address, b: Address): boolean {
  return a.path.replace(/\/$/, "") === b.path.replace(/\/$/, "");
}

/** The page load's section, as the inline script in <head> left it (`SECTION_ARRIVAL_SCRIPT`). */
export interface PendingArrival {
  /** The path the page loaded at. */
  path: string;
  /** The section's hash, with its `#`. */
  hash: string;
}

/**
 * The page load's section that still waits, in the browser.
 * @returns it, or undefined when none waits or on the server
 */
export function pendingArrival(): PendingArrival | undefined {
  return typeof window === "undefined"
    ? undefined
    : (window as unknown as Record<string, PendingArrival | undefined>)[SECTION_ARRIVAL_KEY];
}

/** Forgets the page load's section: it has been arrived at, or the page has moved on. */
export function forgetArrival() {
  delete (window as unknown as Record<string, unknown>)[SECTION_ARRIVAL_KEY];
}
