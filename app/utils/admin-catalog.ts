import type { Review } from "#shared/constants";
import type { GameFilter } from "#shared/utils/admin-catalog";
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
