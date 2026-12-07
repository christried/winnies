// A Share Link is a name and a code, and only the code counts (ADR 0009, #610): `/s/<name>-<code>`, with the Overlay
// under it. Server and client build and read every address here.

/**
 * The characters of a share code: lower-case letters and digits without the look-alikes 0, o, 1, l and i. The database
 * draws the codes from the same ones (`draw_share_code()`, migration 0011).
 */
export const SHARE_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
/** A share code's length: about 900 million codes, too many to try (ADR 0009). */
export const SHARE_CODE_LENGTH = 6;

// The alphabet and the length once more, as a pattern.
const SHARE_CODE = /^[a-hjkmnp-z2-9]{6}$/;
// The code at a segment's end: the whole segment, or what follows the name part's hyphen.
const SEGMENT_CODE = /(?:^|-)([a-hjkmnp-z2-9]{6})$/;

/** What an address is built from: the Winnie's name and its share code. */
export interface SharedAddressSource {
  name: string;
  shareCode: string;
}

/** A Winnie's two public addresses. */
export interface ShareLinks {
  /** The Shared View: the Share Link. */
  view: string;
  /** The Overlay, for OBS. */
  overlay: string;
}

/**
 * Whether a text is a share code.
 * @param text what to check
 * @returns true for six characters of the code's alphabet
 */
export function isShareCode(text: string): boolean {
  return SHARE_CODE.test(text);
}

const SPELLED_OUT: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

/**
 * A Winnie's name made readable for an address: lower case, ä, ö, ü and ß spelled out, other letters without their
 * accents, anything else a hyphen, with runs of hyphens collapsed and none at either end.
 * @param name the Winnie's name
 * @returns the name part; empty when nothing of the name is left, as for one of emoji or Japanese only
 */
function shareNamePart(name: string): string {
  return name
    // An umlaut typed as a letter and its dots becomes the one letter the spelling-out knows.
    .normalize("NFC")
    .toLowerCase()
    .replace(/[äöüß]/g, letter => SPELLED_OUT[letter]!)
    // Splits a letter from its accents, which the next step turns into hyphens with everything else; "é" becomes "e".
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Where a Winnie's Shared View is: its address without the origin.
 * @param winnie the Winnie's name and share code
 * @returns `/s/<name>-<code>`, or `/s/<code>` when nothing of the name is left
 */
export function sharePath(winnie: SharedAddressSource): string {
  const name = shareNamePart(winnie.name);
  return `/s/${name
    ? `${name}-`
    : ""}${winnie.shareCode}`;
}

/**
 * Where a Winnie's Overlay is: its address without the origin.
 * @param winnie the Winnie's name and share code
 * @returns the Shared View's path and `/overlay`
 */
export function overlayPath(winnie: SharedAddressSource): string {
  return `${sharePath(winnie)}/overlay`;
}

/**
 * A Winnie's Shared View and Overlay addresses (#396). Everything that hands out a link hands out these.
 * @param origin the site's origin, e.g. "https://winnies.example"
 * @param winnie the Winnie's name and share code
 * @returns both addresses
 */
export function shareLinks(origin: string, winnie: SharedAddressSource): ShareLinks {
  return { view: `${origin}${sharePath(winnie)}`, overlay: `${origin}${overlayPath(winnie)}` };
}

/**
 * Reads the share code out of an address's segment after `/s/`. The name part is decoration and is not read.
 * @param segment the segment, e.g. "kitty-vs-the-world-x7k2qp" or "x7k2qp"
 * @returns the code, or null when the segment ends in none
 */
export function shareCodeOf(segment: string): string | null {
  return SEGMENT_CODE.exec(segment)?.[1] ?? null;
}

// A Share Link from before 1.5.0: `/shared/<uuid>`, with the Overlay under it.
const OLD_ADDRESS = /^\/shared\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(\/overlay)?\/?$/i;

/** What an address from before 1.5.0 names: its Winnie by the old UUID, and which of the two surfaces. */
export interface OldShareAddress {
  shareSlug: string;
  overlay: boolean;
}

/**
 * Reads a Share Link from before 1.5.0, which keeps leading to its Winnie forever (ADR 0009).
 * @param pathname a request's path, without its query
 * @returns the UUID and whether the address is the Overlay's, or null for any other path
 */
export function oldShareAddress(pathname: string): OldShareAddress | null {
  const match = OLD_ADDRESS.exec(pathname);
  return match
    ? {
        shareSlug: match[1]!.toLowerCase(),
        overlay: match[2] !== undefined,
      }
    : null;
}
