import type { Page } from "@playwright/test";
import { expect } from "../fixtures";

// A page's entrance (#650, #729): its parts (`data-entrance`) wait out of sight and then come in, moved and scaled. A
// test that measures a part's box, or presses where a part was, waits it out first.

/**
 * The parts that are not at rest: still waiting out of sight, moving, or not fully shown.
 * @param page the page
 * @returns a short description of each, empty when every part stands at rest
 */
export function notAtRest(page: Page): Promise<string[]> {
  return page.evaluate(() => [
    ...document.querySelectorAll<HTMLElement>("[data-entrance]"),
  ].filter(el => el.hasAttribute("data-entrance-wait")
    || el.getAnimations().some(a => a.playState === "running")
    || getComputedStyle(el).opacity !== "1").map(el => `${el.tagName} ${el.textContent?.trim().slice(0, 30)}`));
}

/**
 * Waits until the entrance's parts in view have come in and every part stands at rest. Parts below the view that wait
 * until they are scrolled to are not waited for.
 * @param page the page, its entrance started
 */
export async function entranceInView(page: Page) {
  await expect(page.locator("[data-entrance]").first()).toBeAttached();
  await expect.poll(() => page.evaluate(() => [
    ...document.querySelectorAll<HTMLElement>("[data-entrance]"),
  ].filter((el) => {
    const box = el.getBoundingClientRect();
    if (el.hasAttribute("data-entrance-wait"))
      return box.top < innerHeight - 40 && box.bottom > 0;
    return el.getAnimations().some(a => a.playState === "running");
  }).length)).toBe(0);
}
