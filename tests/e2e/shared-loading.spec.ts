import type { Page } from "@playwright/test";
import type { SeededWinnie } from "../support/owner-api";
import { shareApiPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { navigateInBrowser } from "./support/navigate";
import { seedSpeedrunWinnie } from "./support/winnies";

// Loading on the Shared View (#445, frame 17a, the 200 ms rule): a load the server renders never shows it. A Viewer
// who reaches the page by navigation in the browser, with the data still on its way, sees the skeleton only when the
// wait lasts. The Owner acts through the API (`ownerPage.request`); the default `page` is a signed-out Viewer.

const NAME = "Loading test Winnie";
const FETCHING = "Fetching the latest.";

/**
 * Holds back the Share Link's answers, then lets them through.
 * @param page the Viewer's page
 * @param winnie the seeded Winnie
 * @param ms how long each answer waits
 */
async function slowShareApi(page: Page, winnie: SeededWinnie, ms: number) {
  await page.route(`**${shareApiPath(winnie)}`, async (route) => {
    await new Promise(resolve => setTimeout(resolve, ms));
    await route.continue();
  });
}

test("a page the server renders never shows Loading", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await slowShareApi(page, winnie, 800);

  const response = await page.goto(sharePath(winnie));

  expect(await response!.text()).not.toContain(FETCHING);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await expect(page.getByText(FETCHING)).toHaveCount(0);
});

/**
 * Holds the Share Link's next answer until the test lets it through.
 * @param page the Viewer's page
 * @param winnie the seeded Winnie
 * @returns `asked`, settled once the page's request is held; `answer`, which lets it through
 */
async function holdShareApi(page: Page, winnie: SeededWinnie) {
  let asked!: () => void;
  let answer!: () => void;
  const held = new Promise<void>(resolve => (answer = resolve));
  const reached = new Promise<void>(resolve => (asked = resolve));
  await page.route(`**${shareApiPath(winnie)}`, async (route) => {
    asked();
    await held;
    await route.continue();
  });
  return { asked: reached, answer };
}

/**
 * Puts the Viewer on the Landing on the test's clock, held still: the 200 ms count the page's own time, which moves only
 * when the test says, so neither the runner's load nor the server's answer time can make the wait last.
 * @param page the Viewer's page
 */
async function visitOnHeldClock(page: Page) {
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1_000);
  await visit(page, "/");
}

test("data that arrives within 200 ms shows no skeleton", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await visitOnHeldClock(page);
  const share = await holdShareApi(page, winnie);
  // Every state the page passes through is looked at: the text of the skeleton must never be on it.
  await page.evaluate((fetching) => {
    const seen = window as unknown as { sawLoading: boolean };
    seen.sawLoading = false;
    new MutationObserver(() => {
      if (document.body.textContent.includes(fetching))
        seen.sawLoading = true;
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }, FETCHING);

  await navigateInBrowser(page, sharePath(winnie));
  await share.asked;
  // The data arrives 150 ms into the wait.
  await page.clock.runFor(150);
  share.answer();

  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  // Long past the 200 ms: the skeleton the wait would have brought does not come late either.
  await page.clock.runFor(1_000);
  expect(await page.evaluate(() => (window as unknown as { sawLoading: boolean }).sawLoading)).toBe(false);
});

test("data that takes longer shows the skeleton with Fetching the latest, then the page", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await visitOnHeldClock(page);
  const share = await holdShareApi(page, winnie);

  await navigateInBrowser(page, sharePath(winnie));
  await share.asked;

  const busy = page.getByRole("region", { name: "Loading this Winnie" });
  // Not before the 200 ms are up, and once they are.
  await page.clock.runFor(150);
  await expect(page.getByText(FETCHING)).toHaveCount(0);
  await page.clock.runFor(50);
  await expect(busy).toHaveAttribute("aria-busy", "true");
  await expect(page.getByText(FETCHING)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toHaveCount(0);
  // Copy link already works: the header has it, and the Share Link reaches the clipboard.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(sharePath(winnie));

  share.answer();
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await expect(busy).toHaveCount(0);
  await expect(page.getByText(FETCHING)).toHaveCount(0);
  await expect(page.getByText("Updated just now")).toBeVisible();
});
