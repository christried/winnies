import type { Review } from "#shared/constants";
import type { AdminCatalogCounts, GameFilter } from "#shared/utils/admin-catalog";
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
export const REVIEW_WORDS: Record<GameFilter, MessageKey> = {
  unreviewed: "admin.catalog.review.unreviewed",
  approved: "admin.catalog.review.approved",
  rejected: "admin.catalog.review.rejected",
  all: "admin.catalog.review.all",
} satisfies Record<Review | "all", MessageKey>;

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
