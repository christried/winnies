import type { BrowserContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { LANGUAGE_COOKIE } from "../../../shared/constants";

/**
 * A signed-out browser that chose a language in an earlier visit: the cookie the cog leaves. Only a choice gives German
 * (ADR 0010); the browser's own languages do not.
 *
 * @param context the browser context
 * @param baseURL the app's address
 * @param language "en" or "de"
 */
export async function chooseLanguageInBrowser(context: BrowserContext, baseURL: string, language: "en" | "de"): Promise<void> {
  await context.addCookies([
    { name: LANGUAGE_COOKIE, value: language, url: baseURL },
  ]);
}

/**
 * Puts a Preference on the signed-in Owner's account, as the settings popover does.
 *
 * @param page a page that holds the Owner's session
 * @param preference the theme, Reduce motion, the language, or several
 * @param preference.theme "light", "dark" or "system"
 * @param preference.reduceMotion whether Reduce motion is on
 * @param preference.language "en" or "de"
 */
export async function saveToAccount(page: Page, preference: { theme?: string; reduceMotion?: boolean; language?: string }): Promise<void> {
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
  if (preference.language !== undefined) {
    expect((await page.request.put("/api/user/language", {
      data: { language: preference.language },
    })).ok()).toBe(true);
  }
}
