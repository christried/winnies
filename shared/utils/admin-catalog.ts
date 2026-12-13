import type { Review } from "../constants";
import { REVIEWS } from "../constants";

// The admin panel's Catalog (spec #654): what its lists and its nav's count read from the admin API.

/**
 * A Game as the admin panel's list of Games shows it (#702): its name, its Review, how much it is played and how many
 * of its Win Conditions wait for their Review (#703).
 */
export interface AdminGame {
  id: string;
  /** The name the Catalog suggests it by. */
  name: string;
  review: Review;
  /** The distinct Owners with a Challenge on it. */
  ownerCount: number;
  /** Its Challenges, across all Owners. */
  challengeCount: number;
  /** Its Unreviewed Win Conditions; none while the Game is Rejected, which takes them out with it. */
  unreviewedWinConditionCount: number;
}

/** A spelling the Challenges of a Game use for it, trimmed, and how many use it (#703). */
export interface AdminSpelling {
  spelling: string;
  challengeCount: number;
}

/**
 * A Win Condition as a Game's page shows it (#703): its name, whether an Admin fixed it (#704), its Review and how much
 * it is played. The empty one is "no Win Condition", its name empty. Later tickets add their fields here: the counted
 * times and the Expected time (#705).
 */
export interface AdminWinCondition {
  id: string;
  /** The name the Catalog suggests it by: an Admin's fix, else the majority's; empty for no Win Condition. */
  name: string;
  /** Whether the name is an Admin's fix (#704), which clearing gives back to the majority's. */
  nameFixed: boolean;
  review: Review;
  /** The distinct Owners with a Challenge on it. */
  ownerCount: number;
  /** Its Challenges, across all Owners. */
  challengeCount: number;
}

/**
 * A Game as its page in the admin panel shows it (#703): its name and whether an Admin fixed it (#704), its Review, the
 * spellings its Challenges use, the most used first, and its Win Conditions, the most played first.
 */
export interface AdminGameDetail {
  id: string;
  /** The name the Catalog suggests it by: an Admin's fix, else the majority's. */
  name: string;
  /** Whether the name is an Admin's fix (#704), which clearing gives back to the majority's. */
  nameFixed: boolean;
  review: Review;
  spellings: AdminSpelling[];
  winConditions: AdminWinCondition[];
}

/** What an Admin's fix of a Game's or a Win Condition's name answers, and its clearing (#704): the name shown now. */
export interface AdminNameFix {
  id: string;
  name: string;
  nameFixed: boolean;
}

/** What an Admin's Review of a Win Condition answers (#703): its Review, and its Game's, which approving it approves. */
export interface AdminWinConditionReview {
  id: string;
  review: Review;
  game: { id: string; review: Review };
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
 * What waits for an Admin in the Catalog (spec #654), each count by its name: the Unreviewed Games (#702) and the
 * Unreviewed Win Conditions of Games that are not Rejected (#703). Later tickets add their own counts here; the nav
 * shows their sum (`waitingInCatalog`).
 */
export interface AdminCatalogCounts {
  unreviewedGames: number;
  unreviewedWinConditions: number;
}

/**
 * Everything that waits in the Catalog, for the count on the nav.
 * @param counts the counts the admin API answered
 * @returns their sum
 */
export function waitingInCatalog(counts: AdminCatalogCounts): number {
  return Object.values(counts).reduce((sum, count) => sum + count, 0);
}
