import type { Review } from "#shared/constants";
import type { AdminCatalogCounts, GameFilter } from "#shared/utils/admin-catalog";
import type { Genre, GenresSetBy } from "#shared/utils/genres";
import type { MessageKey } from "./translate";

// The admin panel's Catalog page (spec #654, #702): its two lists and the words of a Review.

/** One of the Catalog's lists. */
export type CatalogList = "games" | "time-checks";

/** The Catalog's lists, in their order, switched like the nav. */
export const CATALOG_LISTS: readonly { list: CatalogList; to: string; label: MessageKey }[] = [
  { list: "games", to: "/admin/catalog", label: "admin.catalog.games" },
  { list: "time-checks", to: "/admin/catalog/time-checks", label: "admin.catalog.timeChecks" },
];

/** The word of each Review, and of the filter for every Review. */
export const REVIEW_WORDS = {
  unreviewed: "admin.catalog.review.unreviewed",
  approved: "admin.catalog.review.approved",
  rejected: "admin.catalog.review.rejected",
  all: "admin.catalog.review.all",
} as const satisfies Record<Review | "all", MessageKey>;

/** The word of each filter of the list of Games: the Reviews', and the Games that fit no Genre (#712). */
export const GAME_FILTER_WORDS = {
  ...REVIEW_WORDS,
  "fits-no-genre": "admin.catalog.gameList.fitsNoGenre",
} as const satisfies Record<GameFilter, MessageKey>;

/** The name of each Genre (spec #655, #711), in both message files. */
export const GENRE_WORDS = {
  action: "common.genres.action",
  adventure: "common.genres.adventure",
  platformer: "common.genres.platformer",
  metroidvania: "common.genres.metroidvania",
  shooter: "common.genres.shooter",
  fighting: "common.genres.fighting",
  racing: "common.genres.racing",
  sports: "common.genres.sports",
  puzzle: "common.genres.puzzle",
  strategy: "common.genres.strategy",
  rpg: "common.genres.rpg",
  roguelike: "common.genres.roguelike",
  soulslike: "common.genres.soulslike",
  horror: "common.genres.horror",
  survival: "common.genres.survival",
  simulation: "common.genres.simulation",
  sandbox: "common.genres.sandbox",
  rhythm: "common.genres.rhythm",
  party: "common.genres.party",
} as const satisfies Record<Genre, MessageKey>;

/** What a Game's page says of its Genres, by who set them (#711). */
export const GENRES_SET_BY_WORDS = {
  none: "admin.catalog.game.noGenres",
  winnies: "admin.catalog.game.genresByWinnies",
  admin: "admin.catalog.game.genresByAdmin",
} as const satisfies Record<GenresSetBy, MessageKey>;

/**
 * What waits in each of the Catalog's lists, for its switch: in the Games, the Unreviewed Games and the Unreviewed Win
 * Conditions of those not Rejected (#703); in the Time checks, the open ones (#705).
 * @param counts the counts the admin API answered, none before it has
 * @returns each list's count; none for a list whose count is not known
 */
export function catalogListCounts(counts: AdminCatalogCounts | null | undefined): Partial<Record<CatalogList, number>> {
  return counts
    ? {
        "games": counts.unreviewedGames + counts.unreviewedWinConditions,
        "time-checks": counts.openTimeChecks,
      }
    : {};
}
