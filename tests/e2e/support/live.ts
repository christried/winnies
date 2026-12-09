import type { Page } from "@playwright/test";
import { test } from "../fixtures";

// The live Workspace (#669, spec #165) in the e2e suite: the same Owner in a second browser context, and a tab that goes
// away and comes back. Shared by the live Workspace's specs, the tab title's and the clock swap's.

/** The same Owner in two browser contexts, as on a PC and a phone: `otherPage` is the second. */
export const live = test.extend<{ otherPage: Page }>({
  // A second browser context with the same Owner's session: another device of the same Owner.
  otherPage: async ({ browser, owner, clientAddress }, use) => {
    const context = await browser.newContext({ extraHTTPHeaders: clientAddress });
    await context.addCookies(owner.cookies);
    await use(await context.newPage());
    await context.close();
  },
});

/**
 * Makes the tab say it is hidden, or back. Headless Chromium has no hidden state to enter, so the page is told. A return
 * to the tab polls at once (#669); a window focus no longer asks anything. Away first, so no poll asked before a change
 * is shown after the return.
 * @param page the page
 * @param hidden whether the tab is away
 */
export async function setHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((value) => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => value,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}
