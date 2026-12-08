import type { Translate } from "../../app/utils/translate";
import type { CompletableChallenge } from "./winnie-completion";
import { isWinnieComplete } from "./winnie-completion";

/** What a Shared View's tags read of its Winnie: its name and its Challenges' statuses. */
export interface TextTagsWinnie {
  name: string;
  challenges: readonly CompletableChallenge[];
}

/** The page whose text tags are asked for. */
export type TextTagsPage
  = | { page: "landing" }
    | { page: "gone" }
    | { page: "overlay" }
    | { page: "imprint" }
    | { page: "privacy" };

/** The Imprint's and the Privacy Policy's names (#534), in English as the footer gives them: their titles and tab titles. */
export const LEGAL_PAGE_NAMES = { imprint: "Imprint", privacy: "Privacy Policy" } as const;

/** A page's text tags (#189): what a link preview reads, and whether search engines are kept out. */
export interface TextTags {
  title: string;
  /** Left out where #189 gives none (the Overlay). */
  description?: string;
  noindex: boolean;
}

/**
 * Each page's text tags from #189's table, in English. The app's typographic apostrophe stands where the table has a
 * straight one (#187 A8). The pages a Share Link opens (Gone, the Overlay; a Shared View's are `sharedTextTags`) are
 * kept out of search (spec #456), and so are the Imprint and the Privacy Policy (#534), whose titles are English as the
 * footer names them.
 *
 * @param page which page asks: the Landing, Gone, the Overlay, the Imprint or the Privacy Policy
 * @returns the title and description for `og:title` and `og:description`, and whether the page is `noindex`
 */
export function textTags(page: TextTagsPage): TextTags {
  switch (page.page) {
    case "landing":
      return { title: "Winnies", description: "Challenge runs, but make it a party.", noindex: false };
    case "gone":
      return { title: "This Winnie doesn’t exist (anymore).", description: "The link may have been deleted by its Owner.", noindex: true };
    case "overlay":
      return { title: "Overlay · Winnies", noindex: true };
    case "imprint":
    case "privacy":
      return { title: `${LEGAL_PAGE_NAMES[page.page]} · Winnies`, noindex: true };
  }
}

/**
 * The Changelog's text tags (#189), in the page's language like its notes and its Preview Card (#641): its title and
 * "What’s new in Winnies.", indexable. An unfurler sends no Preference and gets English (ADR 0008).
 *
 * @param t the translate function in the page's language
 * @returns the title, the line and `noindex: false`
 */
export function changelogTextTags(t: Translate): TextTags {
  return {
    title: t("changelog.title", { brand: "Winnies" }),
    description: t("changelog.description"),
    noindex: false,
  };
}

/**
 * A Shared View's text tags (#189, #611), in its Owner's language like its Preview Card: the Winnie's name, the Owner's
 * words, and its won count, or #189's Complete line. A Winnie with no Challenges says so, as its summary does, rather
 * than "0 / 0". Kept out of search, as every page a Share Link opens.
 *
 * @param winnie the Winnie the Shared View shows
 * @param t the translate function in the Owner's language
 * @returns the name, and "2 / 5 Challenges won", "All 5 Challenges won." or "No Challenges yet"
 */
export function sharedTextTags(winnie: TextTagsWinnie, t: Translate): TextTags {
  const total = winnie.challenges.length;
  const won = winnie.challenges.filter(challenge => challenge.status === "won").length;
  let description: string;
  if (total === 0)
    description = t("previewCard.description.none");
  else if (isWinnieComplete([...winnie.challenges]))
    description = t("previewCard.description.complete", { total }, total);
  else
    description = t("previewCard.description.won", { won, total });
  return { title: winnie.name, description, noindex: true };
}
