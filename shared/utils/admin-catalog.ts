import type { Review } from "../constants";
import { REVIEWS } from "../constants";

// The admin panel's Catalog (spec #654): what its lists and its nav's count read from the admin API.

/** A Game as the admin panel's list of Games shows it (#702): its name, its Review and how much it is played. */
export interface AdminGame {
  id: string;
  /** The name the Catalog suggests it by. */
  name: string;
  review: Review;
  /** The distinct Owners with a Challenge on it. */
  ownerCount: number;
  /** Its Challenges, across all Owners. */
  challengeCount: number;
}

/**
 * A part of one of the panel's long lists (spec #654): at most `ADMIN_PART_SIZE` rows, and whether more follow. The next
 * part is asked for after the id of the last row shown (`after`), so a row a write took out of the list meanwhile moves
 * no other row past the part's edge.
 */
export interface AdminPart<Row> {
  rows: Row[];
  /** Whether rows follow the last one of this part. */
  more: boolean;
}

/** What the list of Games is filtered by: one Review, or `all`. Unreviewed is the list's first. */
export const GAME_FILTERS = [...REVIEWS, "all"] as const;

/** A filter of the list of Games. */
export type GameFilter = typeof GAME_FILTERS[number];

/**
 * What waits for an Admin in the Catalog (spec #654), each count by its name: for now the Unreviewed Games (#702).
 * Later tickets add their own counts here; the nav shows their sum (`waitingInCatalog`).
 */
export interface AdminCatalogCounts {
  unreviewedGames: number;
}

/**
 * Everything that waits in the Catalog, for the count on the nav.
 * @param counts the counts the admin API answered
 * @returns their sum
 */
export function waitingInCatalog(counts: AdminCatalogCounts): number {
  return Object.values(counts).reduce((sum, count) => sum + count, 0);
}
