import { overlayPath, SHARE_CODE_ALPHABET, SHARE_CODE_LENGTH, sharePath } from "../../shared/utils/share-links";

// A Winnie's public addresses, for both suites (ADR 0009, #610): a test asks here for the address of the Winnie it
// seeded and writes none down itself. The Shared View's and the Overlay's paths are the app's own builder's.
export { overlayPath, sharePath };

/** What the public share API is asked by: a Winnie's share code. */
interface Shared {
  shareCode: string;
}

/**
 * The public share API's address of a Winnie: what the Shared View and the Overlay load and poll.
 * @param winnie the Winnie, or anything with its share code
 * @returns the path of its snapshot
 */
export function shareApiPath(winnie: Shared): string {
  return `/api/share/${winnie.shareCode}`;
}

/**
 * The Overlay's own snapshot of a Winnie (#688): the share API's, with its Owner's Overlay settings.
 * @param winnie the Winnie, or anything with its share code
 * @returns the path the Overlay loads and polls
 */
export function overlayApiPath(winnie: Shared): string {
  return `${shareApiPath(winnie)}/overlay`;
}

/**
 * The address Play this myself! posts to, for a Copy of the Winnie behind a Share Link.
 * @param winnie the Winnie, or anything with its share code
 * @returns the path of its copy route
 */
export function copyApiPath(winnie: Shared): string {
  return `${shareApiPath(winnie)}/copy`;
}

/**
 * The public read of a Gauntlet's Runs (#736): what the Shared View loads when Runs opens.
 * @param winnie the Winnie, or anything with its share code
 * @returns the path of its Runs
 */
export function runsApiPath(winnie: Shared): string {
  return `${shareApiPath(winnie)}/runs`;
}

/** A share code no Winnie has: "0" is not in the codes' alphabet, so the API refuses it before it looks. */
export const NO_SHARE_CODE = "000000";

/**
 * A well-formed share code that no Winnie has, as far as chance allows: one in 900 million meets a seeded Winnie's.
 * @returns six characters of the codes' alphabet
 */
export function unusedShareCode(): string {
  return Array.from({ length: SHARE_CODE_LENGTH }, () => SHARE_CODE_ALPHABET[Math.floor(Math.random() * SHARE_CODE_ALPHABET.length)]).join("");
}

/**
 * The Shared View's address of a Winnie that does not exist: Gone.
 * @returns a path with a share code no Winnie has
 */
export function goneSharePath(): string {
  return sharePath({
    name: "No such Winnie",
    shareCode: unusedShareCode(),
  });
}
