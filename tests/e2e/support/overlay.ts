import type { Page } from "@playwright/test";
import { PAGE_DOTS } from "../../support/overlay-parts";

/**
 * The games of the Overlay's rows on show.
 * @param page the Overlay
 * @returns a locator of them
 */
export function overlayGames(page: Page) {
  return page.getByRole("listitem").locator("[data-game]");
}

/**
 * The Overlay's page dots, one a page.
 * @param page the Overlay
 * @returns a locator of them
 */
export function overlayDots(page: Page) {
  return page.locator(PAGE_DOTS);
}
