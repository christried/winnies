import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { PagingConfig } from "../overlay-paging";
import type { FitWinnie } from "./fit";
import { rowsThatFit } from "./fit";

/**
 * How the Overlay pages by its Owner's settings (#688, spec #477): the chosen Challenges a page, or what fits the source
 * when that is fewer (`rowsThatFit`), the chosen seconds a page, and the Won Challenges at the end or hidden.
 * @param settings the Owner's choices, or the defaults
 * @param winnie what of the Winnie on show changes the rows' height
 * @returns the paging's config (`overlay-paging.ts`)
 */
export function overlayPaging(settings: OverlaySettings, winnie: FitWinnie): PagingConfig {
  return {
    size: Math.min(settings.perPage, rowsThatFit(settings, winnie)),
    ms: settings.pageSeconds * 1000,
    hideWon: settings.won === "hidden",
  };
}
