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
    | { page: "shared"; winnie: TextTagsWinnie }
    | { page: "changelog" }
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
 * Each page's text tags from #189's table. The app's typographic apostrophe stands where the table has a straight one
 * (#187 A8). The pages a Share Link opens (a Shared View, Gone, the Overlay) are kept out of search (spec #456), and so
 * are the Imprint and the Privacy Policy (#534), whose titles are English as the footer names them.
 *
 * @param page the page, and for a Shared View the Winnie it shows
 * @returns the title and description for `og:title` and `og:description`, and whether the page is `noindex`
 */
export function textTags(page: TextTagsPage): TextTags {
  switch (page.page) {
    case "landing":
      return { title: "Winnies", description: "Challenge runs, but make it a party.", noindex: false };
    case "changelog":
      return { title: "Changelog · Winnies", description: "What’s new in Winnies.", noindex: false };
    case "shared":
      return {
        title: page.winnie.name,
        description: sharedLine(page.winnie.challenges),
        noindex: true,
      };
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
 * A Shared View's description: the won count, or #189's Complete line. A Winnie with no Challenges says so, as its
 * summary does, rather than "0 / 0".
 *
 * @param challenges the Winnie's Challenges
 * @returns "2 / 5 Challenges won", "All 5 Challenges won." or "No Challenges yet"
 */
function sharedLine(challenges: readonly CompletableChallenge[]): string {
  const total = challenges.length;
  if (total === 0)
    return "No Challenges yet";
  if (isWinnieComplete([...challenges]))
    return `All ${total} Challenges won.`;
  const won = challenges.filter(challenge => challenge.status === "won").length;
  return `${won} / ${total} Challenges won`;
}
