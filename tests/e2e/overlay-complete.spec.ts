import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { countRain } from "./support/particles";

// Complete on the Overlay (#450, spec #432, #182, #184): the Won that completes the Winnie plays its stamp, then the
// Complete entrance (C03) when a poll's snapshot shows first completed at go from empty to set, with rain from the
// surface's particle layer. A load, a reload and a Complete again after an un-win show only the resting Complete with
// its banner, and no particles. The Owner acts through the API; the default `page` is the signed-out Streamer's browser
// source. C03's rain is the only one that starts above the viewport (`countRain`). The hold of the rotation through
// the entrance is a unit test of `app/utils/overlay-paging.ts`; the entrance's look and motion are the component tests'.

/** The poll's 5 s, and room for the request and the render. */
const POLL_WAIT_MS = 5_000 + 5_000;
/** Longer than the stamp's 2.7 s and its leaving: the entrance follows it. */
const STAMP_WAIT_MS = 10_000;

test.use({
  viewport: { width: 1920, height: 1080 },
});

test("the first Complete plays the stamp and then the entrance, once: not on reload and not after an un-win", async ({ page, ownerPage }) => {
  test.setTimeout(120_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Finished on stream",
    challenges: [
      { game: "Speedrun" },
      { game: "Boss Rush" },
    ],
  });
  const [first, last] = winnie.challengeIds as [string, string];
  const won = (id: string, status: "won" | "todo") => ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${id}`, { status });
  await won(first, "won");

  await visit(page, overlayPath(winnie));
  const stamp = page.locator("[data-won-stamp]");
  const banner = page.getByText("Every Challenge Won - 2 / 2 won");
  await expect(page.getByText("1 / 2 won", { exact: true })).toBeVisible();
  await expect(banner).toHaveCount(0);

  const rain = await countRain(page);
  await won(last, "won");
  await expect(stamp).toBeVisible({ timeout: POLL_WAIT_MS });
  // The stamp first: no banner and no rain while it shows.
  await expect(banner).toHaveCount(0);
  expect(await rain()).toBe(0);
  await expect(banner).toBeVisible({ timeout: STAMP_WAIT_MS });
  await expect(stamp).toHaveCount(0);
  await expect.poll(rain).toBeGreaterThan(0);

  // A reload of the Complete Winnie shows the resting state only.
  await page.reload();
  await expect(banner).toBeVisible();
  const rainAfterReload = await countRain(page);
  // There is no event for "nothing happened": C03 would rain well inside this wait.
  await page.waitForTimeout(1500);
  expect(await rainAfterReload()).toBe(0);

  // An un-win takes Complete away; Complete again plays the stamp only.
  await won(last, "todo");
  await expect(banner).toHaveCount(0, { timeout: POLL_WAIT_MS });
  const rainAgain = await countRain(page);
  await won(last, "won");
  await expect(stamp).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(banner).toBeVisible({ timeout: STAMP_WAIT_MS });
  await page.waitForTimeout(1500);
  expect(await rainAgain()).toBe(0);
});

test("with reduced motion, the first Complete shows the banner with no rain", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Quietly finished",
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, overlayPath(winnie));
  const banner = page.getByText("Every Challenge Won - 1 / 1 won");

  const rain = await countRain(page);
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "won" });
  await expect(banner).toBeVisible({ timeout: POLL_WAIT_MS + STAMP_WAIT_MS });
  await page.waitForTimeout(1500);
  expect(await rain()).toBe(0);
});
