import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * Puts a Preference on the signed-in Owner's account, as the theme popover does.
 *
 * @param page a page that holds the Owner's session
 * @param preference the theme, Reduce motion, or both
 * @param preference.theme "light", "dark" or "system"
 * @param preference.reduceMotion whether Reduce motion is on
 */
export async function saveToAccount(page: Page, preference: { theme?: string; reduceMotion?: boolean }): Promise<void> {
  if (preference.theme !== undefined) {
    expect((await page.request.put("/api/user/theme", {
      data: { theme: preference.theme },
    })).ok()).toBe(true);
  }
  if (preference.reduceMotion !== undefined) {
    expect((await page.request.put("/api/user/motion", {
      data: { reduceMotion: preference.reduceMotion },
    })).ok()).toBe(true);
  }
}
