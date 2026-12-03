import type { Page } from "@playwright/test";

/**
 * Reaches a page by navigation in the browser, as a link in the app would: the page then loads its data in the browser,
 * where the server's render does not wait for it.
 * @param page the page, on any page of the app
 * @param path where to go
 */
export async function navigateInBrowser(page: Page, path: string) {
  await page.evaluate(async (to) => {
    await (window as unknown as { useNuxtApp: () => { $router: { push: (to: string) => Promise<unknown> } } }).useNuxtApp().$router.push(to);
  }, path);
}
