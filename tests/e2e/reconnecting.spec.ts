import type { Page } from "@playwright/test";
import type { SeededWinnie } from "../support/owner-api";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { shareApiPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { navigateInBrowser } from "./support/navigate";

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
 * @param winnie the seeded Winnie
 * @returns lets the poll's requests through again
 */
async function blockPoll(page: Page, winnie: SeededWinnie) {
  const url = `**${shareApiPath(winnie)}`;
  await page.route(url, route => route.abort());
  return () => page.unroute(url);
}

/**
 * Waits for the next poll the Viewer's page sends.
 * @param page the Viewer's page
 * @param winnie the seeded Winnie
 * @param timeout how long to wait for it
 * @returns the request
 */
function nextPoll(page: Page, winnie: SeededWinnie, timeout: number) {
  return page.waitForRequest(request => request.url().endsWith(shareApiPath(winnie)), { timeout });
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
  await visit(page, sharePath(winnie));
  const stars = page.getByRole("listitem").filter({ hasText: "Collect stars" });
  const speedrun = page.getByRole("listitem").filter({ hasText: "Speedrun" });
  const banner = page.locator("[data-reconnect-banner]");
  const content = page.getByRole("main");
  const liveRegion = page.locator("[data-live-region]");
  await expect(stars).toContainText("0 / 120");

  const allow = await blockPoll(page, winnie);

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
  const retried = nextPoll(page, winnie, 1_000);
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
  await visit(page, sharePath(winnie));
  const banner = page.locator("[data-reconnect-banner]");
  await expect(page.getByRole("listitem")).toContainText("0 / 120");

  const allow = await blockPoll(page, winnie);
  await expect(banner).toContainText("Reconnecting…", { timeout: RECONNECTING_WAIT_MS });
  await allow();
  await banner.getByRole("button", { name: "Retry now" }).click();

  await expect(banner).toContainText("Back live");
  await expect(page.locator("[data-freshness]")).toContainText("This page refreshes itself.");
  await expect(page.locator("[data-freshness]")).not.toContainText("Catching you up");
  await expect(banner).toHaveCount(0, { timeout: BACK_LIVE_WAIT_MS });
  await expect(page.locator("[data-highlight]")).toHaveCount(0);
});

// A first load that fails with anything but a 404 is the poll's first failure (spec #432 "The poll"): no Gone and no
// error page, Loading with the Reconnecting banner once the retry has failed too, and the Winnie as soon as a poll
// answers. The load is made to fail in the browser, where the test can reach it.
test("a first load that fails with a 500 shows Loading, then Reconnecting, and the Winnie once a poll answers, without a reload", async ({ page, ownerPage }) => {
  test.setTimeout(90_000);
  const NAME = "Failed load test Winnie";
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Collect stars", spec: "All of them", target: 120 },
    ],
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, "/");
  const url = `**${shareApiPath(winnie)}`;
  await page.route(url, route => route.fulfill({
    status: 500,
    json: { statusCode: 500 },
  }));
  const banner = page.locator("[data-reconnect-banner]");
  const freshness = page.locator("[data-freshness]");
  const gone = page.getByRole("region", { name: "This Winnie doesn’t exist (anymore)." });

  await navigateInBrowser(page, sharePath(winnie));

  // The first failure is retried in silence: Loading, and nothing about the connection yet.
  await expect(page.getByRole("region", { name: "Loading this Winnie" })).toBeVisible();
  await expect(freshness).toContainText("Fetching the latest.");
  await expect(gone).toHaveCount(0);
  await expect(page.getByText("Something broke on our side.")).toHaveCount(0);
  let navigations = 0;
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame())
      navigations++;
  });

  // The retry fails too: Reconnecting, with no last update to name.
  await expect(banner).toContainText("Reconnecting…", { timeout: RECONNECTING_WAIT_MS });
  await expect(banner).not.toContainText("Last update");
  await expect(freshness).toContainText("Reconnecting…");
  await expect(freshness).not.toContainText("Last update");
  await expect(page.locator("[data-live-region]")).toHaveText("Reconnecting…");
  await expect(page.getByRole("region", { name: "Loading this Winnie" })).toBeVisible();
  await expect(gone).toHaveCount(0);

  await page.unroute(url);
  await banner.getByRole("button", { name: "Retry now" }).click();

  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await expect(page.getByRole("listitem")).toContainText("0 / 120");
  await expect(page.locator("[data-highlight]")).toHaveCount(0);
  await expect(banner).toHaveCount(0, { timeout: BACK_LIVE_WAIT_MS });
  await expect(freshness).toContainText("Updated just now");
  expect(navigations).toBe(0);
});
