import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// Reconnecting and Back live on the Shared View (B02 and B03, #441, spec #432, #173): with the poll's requests blocked
// in the Viewer's browser the banner and the muted content show after the second failure in a row, and with them let
// through again Back live shows, leaves, and the catch-up highlight marks what changed meanwhile. New behaviour of spec
// #432 (ADR-0001). The Viewer's browser asks for reduced motion, so the muted look lands as an inline style and the
// highlight stays until the next change instead of fading: the checks cannot race the motion.

// A first failure is retried after 2 s, and each failure may take the poll's 5 s timeout; plus the first poll's 5 s.
const RECONNECTING_WAIT_MS = 20_000;
// Back live holds 1.6 s before the banner leaves.
const BACK_LIVE_WAIT_MS = 5_000;

/**
 * Blocks the Viewer's poll of a Share Link: every request fails as a network error.
 * @param page the Viewer's page
 * @param slug the Share Link's slug
 * @returns lets the poll's requests through again
 */
async function blockPoll(page: Page, slug: string) {
  const url = `**/api/share/${slug}`;
  await page.route(url, route => route.abort());
  return () => page.unroute(url);
}

/**
 * Waits for the next poll the Viewer's page sends.
 * @param page the Viewer's page
 * @param slug the Share Link's slug
 * @param timeout how long to wait for it
 * @returns the request
 */
function nextPoll(page: Page, slug: string, timeout: number) {
  return page.waitForRequest(request => request.url().endsWith(`/api/share/${slug}`), { timeout });
}

test("the Viewer sees Reconnecting with the timers counting, Retry now polls at once, and Back live catches up what changed", async ({ page, ownerPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Reconnecting test Winnie",
    challenges: [
      { game: "Collect stars", spec: "All of them", target: 120 },
      { game: "Speedrun" },
    ],
  });
  await ownerRequest(ownerPage.request, "POST", `/api/challenges/${winnie.challengeIds[1]!}/timer`, { action: "start" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, `/shared/${winnie.shareSlug}`);
  const stars = page.getByRole("listitem").filter({ hasText: "Collect stars" });
  const speedrun = page.getByRole("listitem").filter({ hasText: "Speedrun" });
  const banner = page.locator("[data-reconnect-banner]");
  const content = page.getByRole("main");
  const liveRegion = page.locator("[data-live-region]");
  await expect(stars).toContainText("0 / 120");

  const allow = await blockPoll(page, winnie.shareSlug);

  await expect(banner).toContainText("Reconnecting…", { timeout: RECONNECTING_WAIT_MS });
  await expect(banner).toContainText(/Last update \d:\d\d ago/);
  await expect(liveRegion).toHaveText("Reconnecting…");
  await expect(content).toHaveCSS("filter", "saturate(0.55)");
  await expect(page.locator("[data-freshness]")).toContainText("Reconnecting…");
  // The timers keep counting from the last snapshot.
  const timer = speedrun.getByRole("timer");
  const counted = await timer.textContent();
  await expect(timer).not.toHaveText(counted!, { timeout: 3_000 });

  // Retry now polls at once: the backoff would wait 5 s.
  const retried = nextPoll(page, winnie.shareSlug, 1_000);
  await banner.getByRole("button", { name: "Retry now" }).click();
  await retried;
  await expect(banner).toContainText("Reconnecting…");

  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}/counter`, { op: "step", delta: 1 });
  await allow();
  await banner.getByRole("button", { name: "Retry now" }).click();

  await expect(banner).toContainText("Back live");
  await expect(liveRegion).toHaveText("Back live.");
  await expect(page.locator("[data-freshness]")).toContainText("Catching you up on what you missed.");
  await expect(content).not.toHaveCSS("filter", "saturate(0.55)");

  await expect(banner).toHaveCount(0, { timeout: BACK_LIVE_WAIT_MS });
  await expect(stars.getByText("0 → 1")).toBeVisible();
  await expect(stars).toContainText("1 / 120");
  await expect(page.locator("[data-highlight]")).toHaveCount(1);
  await expect(page.locator("[data-freshness]")).not.toContainText("Catching you up");
});

test("Back live with nothing changed meanwhile highlights no row and does not catch up", async ({ page, ownerPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Reconnecting test Winnie",
    challenges: [
      { game: "Collect stars", spec: "All of them", target: 120 },
    ],
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, `/shared/${winnie.shareSlug}`);
  const banner = page.locator("[data-reconnect-banner]");
  await expect(page.getByRole("listitem")).toContainText("0 / 120");

  const allow = await blockPoll(page, winnie.shareSlug);
  await expect(banner).toContainText("Reconnecting…", { timeout: RECONNECTING_WAIT_MS });
  await allow();
  await banner.getByRole("button", { name: "Retry now" }).click();

  await expect(banner).toContainText("Back live");
  await expect(page.locator("[data-freshness]")).toContainText("This page refreshes itself.");
  await expect(page.locator("[data-freshness]")).not.toContainText("Catching you up");
  await expect(banner).toHaveCount(0, { timeout: BACK_LIVE_WAIT_MS });
  await expect(page.locator("[data-highlight]")).toHaveCount(0);
});
