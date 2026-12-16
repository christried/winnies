import type { Review, TimeCheckResult } from "../constants";
import type { GenresSetBy } from "./genres";
import { REVIEWS } from "../constants";

// The admin panel's Catalog (spec #654): what its lists and its nav's count read from the admin API.

/**
 * A Game as the admin panel's list of Games shows it (#702): its name, its Review, how much it is played and how many
 * of its Variants wait for their Review (#703).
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
  /** Its Unreviewed Variants, also while the Game is Rejected (only the nav's count leaves those out). */
  unreviewedWinConditionCount: number;
  /** Its Genres' keys (spec #655, #711), in the list's order; none while it has none. */
  genres: string[];
  /** Whether Winnies found no Genre of today's list for it (#712). */
  fitsNoGenre: boolean;
}

/** A spelling the Challenges of a Game use for it, trimmed, and how many use it (#703). */
export interface AdminSpelling {
  spelling: string;
  challengeCount: number;
}

/**
 * A Variant as a Game's page shows it (#703): its name, whether an Admin fixed it (#704), its Review, how much it
 * is played, what its Expected time is made of (#705, #706), and whether it is Countable (ADR 0016, #838). The empty one
 * is "no Variant", its name empty.
 */
export interface AdminWinCondition {
  id: string;
  /** The name the Catalog suggests it by: an Admin's fix, else the majority's; empty for no Variant. */
  name: string;
  /** Whether the name is an Admin's fix (#704), which clearing gives back to the majority's. */
  nameFixed: boolean;
  review: Review;
  /** The distinct Owners with a Challenge on it. */
  ownerCount: number;
  /** Its Challenges, across all Owners. */
  challengeCount: number;
  /** Its counted times that count. */
  countedTimeCount: number;
  /** The median of its counted times per Unit in seconds, none without one: shown beside the Admin's time (#706). */
  medianSeconds: number | null;
  /** The Expected time an Admin set, in seconds (#706), of one Unit; none when it is not set. */
  adminExpectedSeconds: number | null;
  /** Its Expected time in seconds, of one Unit: the Admin's, else the median, none without either. */
  expectedSeconds: number | null;
  /** The Admin's Countable choice (#838), none until set. */
  adminCountable: boolean | null;
  /** Whether it is Countable: the Admin's choice, else whether a counted time that counts came from a Challenge with a Counter. */
  countable: boolean;
}

/**
 * A Game as its page in the admin panel shows it (#703): its name and whether an Admin fixed it (#704), its Review, the
 * spellings its Challenges use, the most used first, and its Variants, the most played first.
 */
export interface AdminGameDetail {
  id: string;
  /** The name the Catalog suggests it by: an Admin's fix, else the majority's. */
  name: string;
  /** Whether the name is an Admin's fix (#704), which clearing gives back to the majority's. */
  nameFixed: boolean;
  review: Review;
  /** Its Genres' keys (spec #655, #711), in the list's order; none while it has none. */
  genres: string[];
  /** Who set its Genres: nobody, Winnies' sorting, or an Admin. */
  genresSetBy: GenresSetBy;
  /** Whether Winnies found no Genre of today's list for it (#712); judged against another list, it is sorted again. */
  fitsNoGenre: boolean;
  spellings: AdminSpelling[];
  winConditions: AdminWinCondition[];
}

/** What an Admin's fix of a Game's or a Variant's name answers, and its clearing (#704): the name shown now. */
export interface AdminNameFix {
  id: string;
  name: string;
  nameFixed: boolean;
}

/**
 * What an Admin's merge of a Game or a Variant into another answers (#707): the one kept, with the name it keeps.
 * The one merged into it is gone.
 */
export interface AdminMerged {
  id: string;
  name: string;
}

/** What an Admin's Genres of a Game answer, and handing it back to Winnies (#711): its Genres and who set them now. */
export type AdminGenres = Pick<AdminGameDetail, "id" | "genres" | "genresSetBy">;

/** What an Admin's Expected time of a Variant answers, and its removal (#706): what the Expected time is made of now. */
export type AdminExpectedTime = Pick<AdminWinCondition, "id" | "medianSeconds" | "adminExpectedSeconds" | "expectedSeconds">;

/** What an Admin's Countable choice of a Variant answers, and its clearing (#838): the choice and Countable now. */
export type AdminCountable = Pick<AdminWinCondition, "id" | "adminCountable" | "countable">;

/** What an Admin's Review of a Variant answers (#703): its Review, and its Game's, which approving it approves. */
export interface AdminWinConditionReview {
  id: string;
  review: Review;
  game: { id: string; review: Review };
}

/**
 * A Won Challenge that waits for its Time check, as the Catalog's list of Time checks shows it (#705): what its Owner
 * typed, what the Catalog calls it, its time and Counter, its Winnie for the link, and what its Variant's counted
 * times make so far. The Admin judges the time; nobody changes it.
 */
export interface AdminTimeCheck {
  /** The Challenge's id. */
  id: string;
  /** Its game as its Owner typed it. */
  game: string;
  /** Its Variant as its Owner typed it; empty for none. */
  spec: string;
  /** The name the Catalog shows its Game by: an Admin's fix (#704), else the majority's. */
  gameName: string;
  /** The name the Catalog shows its Variant by, as its Game's; empty for no Variant. */
  winConditionName: string;
  /** Its Variant, which a check is given in. */
  winConditionId: string;
  /** Its time in seconds, which a check is given for: in a Gauntlet, its time in the Run it was Won in. */
  seconds: number;
  /** Its Counter: its count and its Target, which is 0 without a Counter. */
  count: number;
  target: number;
  /** Its Winnie, which the panel opens from the row. */
  winnieId: string;
  /** Its Variant's counted times that count. */
  countedTimeCount: number;
  /** Its Variant's Expected time in seconds, of one Unit: an Admin's, else the median of its counted times per Unit, none without either. */
  expectedSeconds: number | null;
  /** Whether its Variant is Countable (#838), its Expected time then being for one Unit of a Counter. */
  countable: boolean;
}

/**
 * The time and Units a Time check that Counts counts with (ADR 0016, #839): the Challenge's own unless the Admin corrected
 * them in its row. The Challenge keeps its own either way.
 */
export interface TimeCheckCounted {
  /** The time counted, in seconds. */
  seconds: number;
  /** Its Units, a whole number from 1. */
  units: number;
}

/** What giving a Time check answers (#705): the check, and what its Variant's counted times make now. */
export interface AdminTimeCheckGiven {
  /** The Challenge's id. */
  id: string;
  result: TimeCheckResult;
  winCondition: Pick<AdminTimeCheck, "countedTimeCount" | "expectedSeconds" | "countable"> & { id: string };
}

/**
 * What the list of Games is filtered by: one Review, or `all`, or the Games Winnies found no Genre of today's list for
 * (#712). Unreviewed is the list's first.
 */
export const GAME_FILTERS = [...REVIEWS, "all", "fits-no-genre"] as const;

/** A filter of the list of Games. */
export type GameFilter = typeof GAME_FILTERS[number];

/**
 * Whether the list's filter keeps a Game, as the API's filter does: a Game an Admin gave another Review, or Genres,
 * may have left it (#832).
 * @param game the Game as its row shows it now
 * @param game.review its Review
 * @param game.fitsNoGenre whether it fits no Genre of today's list
 * @param filter the list's filter
 * @returns true when the list has it
 */
export function gameInFilter({ review, fitsNoGenre }: Pick<AdminGame, "review" | "fitsNoGenre">, filter: GameFilter): boolean {
  if (filter === "all")
    return true;
  if (filter === "fits-no-genre")
    return fitsNoGenre;
  return review === filter;
}

/**
 * What waits for an Admin in the Catalog (spec #654), each count by its name: the Unreviewed Games (#702), the
 * Unreviewed Variants of Games that are not Rejected (#703) and the open Time checks (#705), of the whole Catalog
 * or of one Game. The nav shows the whole Catalog's sum (`waitingInCatalog`).
 */
export interface AdminCatalogCounts {
  unreviewedGames: number;
  unreviewedWinConditions: number;
  openTimeChecks: number;
}

/**
 * Everything that waits in the Catalog, for the count on the nav.
 * @param counts the counts the admin API answered
 * @returns their sum
 */
export function waitingInCatalog(counts: AdminCatalogCounts): number {
  return Object.values(counts).reduce((sum, count) => sum + count, 0);
}
