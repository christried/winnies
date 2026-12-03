import type { Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";
import { seedSpeedrunWinnie } from "./support/winnies";

// Loading on the Shared View (#445, frame 17a, the 200 ms rule): a load the server renders never shows it. A Viewer
// who reaches the page by navigation in the browser, with the data still on its way, sees the skeleton only when the
// wait lasts. The Owner acts through the API (`ownerPage.request`); the default `page` is a signed-out Viewer.

const NAME = "Loading test Winnie";
const FETCHING = "Fetching the latest.";

/**
 * Holds back the Share Link's answers, then lets them through.
 * @param page the Viewer's page
 * @param slug the Share Link's slug
 * @param ms how long each answer waits
 */
async function slowShareApi(page: Page, slug: string, ms: number) {
  await page.route(`**/api/share/${slug}`, async (route) => {
    await new Promise(resolve => setTimeout(resolve, ms));
    await route.continue();
  });
}

/**
 * Reaches the Shared View by navigation in the browser, as a link in the app would: the page then loads its data in the
 * browser, where the server's render does not wait for it.
 * @param page the Viewer's page, on any page of the app
 * @param slug the Share Link's slug
 */
async function navigateToShared(page: Page, slug: string) {
  await page.evaluate(async (to) => {
    await (window as unknown as { useNuxtApp: () => { $router: { push: (to: string) => Promise<unknown> } } }).useNuxtApp().$router.push(to);
  }, `/shared/${slug}`);
}

test("a page the server renders never shows Loading", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await slowShareApi(page, winnie.shareSlug, 800);

  const response = await page.goto(`/shared/${winnie.shareSlug}`);

  expect(await response!.text()).not.toContain(FETCHING);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await expect(page.getByText(FETCHING)).toHaveCount(0);
});

test("data that arrives within 200 ms shows no skeleton", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await visit(page, "/");
  await slowShareApi(page, winnie.shareSlug, 50);
  // Every state the page passes through is looked at: the text of the skeleton must never be on it.
  await page.evaluate((fetching) => {
    const seen = window as unknown as { sawLoading: boolean };
    seen.sawLoading = false;
    new MutationObserver(() => {
      if (document.body.textContent.includes(fetching))
        seen.sawLoading = true;
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }, FETCHING);

  await navigateToShared(page, winnie.shareSlug);

  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { sawLoading: boolean }).sawLoading)).toBe(false);
});

test("data that takes longer shows the skeleton with Fetching the latest, then the page", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await visit(page, "/");
  await slowShareApi(page, winnie.shareSlug, 1500);

  await navigateToShared(page, winnie.shareSlug);

  const busy = page.getByRole("region", { name: "Loading this Winnie" });
  await expect(busy).toHaveAttribute("aria-busy", "true");
  await expect(page.getByText(FETCHING)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toHaveCount(0);
  // Copy link already works: the header has it, and the Share Link reaches the clipboard.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`/shared/${winnie.shareSlug}`);

  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible({ timeout: 10_000 });
  await expect(busy).toHaveCount(0);
  await expect(page.getByText(FETCHING)).toHaveCount(0);
  await expect(page.getByText("Updated just now")).toBeVisible();
});
