import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { ownerRequest } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { navigateInBrowser } from "./support/navigate";
import { seedSpeedrunWinnie } from "./support/winnies";

// The Overlay's lost connection and its Gone (#451, frame 18h, B02, #173, #187): while the poll is Reconnecting the
// card's header shows the offline chip and nothing else, and the timers keep counting; an Overlay link whose Winnie is
// deleted, or that no Winnie ever had, shows the Gone card, on load and when a poll answers 404, and never the 404 or
// the 500 page. The Owner acts through the API (`ownerPage.request`); the default `page` is a signed-out Streamer's
// browser source. The look of each state is the stories' (`stories/overlay/overlay-connection.stories.ts`).

const NAME = "Overlay connection test Winnie";

// The poll's cadence (POLL_INTERVAL_MS in app/utils/shared-poll.ts, 5 s) plus 5 s for the request and the render, as
// in gone.spec.ts.
const POLL_WAIT_MS = 5_000 + 5_000;
// Reconnecting's backoff, 5 s and then 10 s, which the polls blocked before the unroute may have used up, plus the same
// 5 s.
const BACK_LIVE_WAIT_MS = 5_000 + 10_000 + 5_000;

test.use({
  viewport: { width: 1920, height: 1080 },
});

/**
 * The checks every Gone on the Overlay shares: the card's two lines, no Winnie and neither error page.
 * @param page the Overlay
 */
async function expectGone(page: Page) {
  const gone = page.getByRole("region", { name: "This Winnie doesn’t exist (anymore)." });
  await expect(gone).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(gone.getByText("Streamer: paste a fresh Overlay link into OBS.")).toBeVisible();
  await expect(page.getByText("This page wandered off.")).toHaveCount(0);
  await expect(page.getByText("Something broke on our side.")).toHaveCount(0);
  await expect(page.getByText(NAME, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("timer")).toHaveCount(0);
}

/**
 * The offline chip in the card's header.
 * @param page the Overlay
 * @returns its locator
 */
function offlineChip(page: Page) {
  return page.locator("[data-offline-chip]");
}

/**
 * The Total Timer's digits as they read now.
 * @param page the Overlay
 * @returns the text of the Total Timer
 */
function totalTime(page: Page) {
  return page.getByRole("timer", { name: "Total Timer" }).textContent();
}

test("an Overlay link that no Winnie ever had shows Gone, not the 404 page", async ({ page }) => {
  await visit(page, `/shared/${randomUUID()}/overlay`);

  await expectGone(page);
});

test("a deleted Winnie's Overlay link shows Gone", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${winnie.id}`);

  await visit(page, `/shared/${winnie.shareSlug}/overlay`);

  await expectGone(page);
});

test("an Overlay whose Winnie the Owner deletes shows Gone without a reload", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await visit(page, `/shared/${winnie.shareSlug}/overlay`);
  await expect(page.getByText(NAME, { exact: true })).toBeVisible();
  let navigations = 0;
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame())
      navigations++;
  });

  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${winnie.id}`);

  await expectGone(page);
  expect(navigations).toBe(0);
});

test("with the polls blocked the chip shows after the second failure while the timers count, and leaves when they work again", async ({ page, ownerPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  await visit(page, `/shared/${winnie.shareSlug}/overlay`);
  await expect(page.getByText(NAME, { exact: true })).toBeVisible();
  await expect(offlineChip(page)).toHaveCount(0);

  let failures = 0;
  await page.route(`**/api/share/${winnie.shareSlug}`, (route) => {
    failures++;
    return route.abort();
  });

  // The first failure is retried in silence, 2 s later.
  await expect.poll(() => failures, { timeout: POLL_WAIT_MS }).toBe(1);
  await expect(offlineChip(page)).toHaveCount(0);

  // The second makes it Reconnecting: the chip, and nothing else.
  await expect(offlineChip(page)).toBeVisible({ timeout: POLL_WAIT_MS });
  expect(failures).toBeGreaterThanOrEqual(2);
  await expect(offlineChip(page)).toHaveText("Offline");
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.getByText(NAME, { exact: true })).toBeVisible();

  // The Total Timer keeps counting from the last snapshot.
  const before = await totalTime(page);
  await expect.poll(() => totalTime(page), { timeout: 5_000 }).not.toBe(before);
  await expect(offlineChip(page)).toBeVisible();

  await page.unroute(`**/api/share/${winnie.shareSlug}`);

  await expect(offlineChip(page)).toHaveCount(0, { timeout: BACK_LIVE_WAIT_MS });
  await expect(page.getByText(NAME, { exact: true })).toBeVisible();
});

// A first load that fails with anything but a 404 is the poll's first failure (spec #432 "The poll"): never Gone and
// never an error page on stream, the skeleton with the offline chip once the retry has failed too, and the Winnie as
// soon as a poll answers. The load is made to fail in the browser, where the test can reach it.
test("a first load that fails with a 500 shows the skeleton, then the offline chip on it, and the Winnie once a poll answers", async ({ page, ownerPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await visit(page, "/");
  const url = `**/api/share/${winnie.shareSlug}`;
  await page.route(url, route => route.fulfill({
    status: 500,
    json: { statusCode: 500 },
  }));
  const card = page.locator("[data-overlay-card]");
  const gone = page.getByRole("region", { name: "This Winnie doesn’t exist (anymore)." });

  await navigateInBrowser(page, `/shared/${winnie.shareSlug}/overlay`);

  // The first failure is retried in silence: the skeleton, and no chip yet.
  await expect(card).toContainText("Loading…");
  await expect(offlineChip(page)).toHaveCount(0);
  await expect(gone).toHaveCount(0);

  // The retry fails too: the chip on the skeleton, and nothing else.
  await expect(offlineChip(page)).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(card).toContainText("Loading…");
  await expect(gone).toHaveCount(0);
  await expect(page.getByText("This page wandered off.")).toHaveCount(0);
  await expect(page.getByText("Something broke on our side.")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveCount(0);

  await page.unroute(url);

  await expect(page.getByText(NAME, { exact: true })).toBeVisible({ timeout: BACK_LIVE_WAIT_MS });
  await expect(offlineChip(page)).toHaveCount(0);
  await expect(card).not.toContainText("Loading…");
});
