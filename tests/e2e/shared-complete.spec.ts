import { ownerRequest, seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { countRain } from "./support/particles";

// Complete on the Shared View (#440, spec #432, #182): a Viewer celebrates the Winnie's first Complete (C05) when a
// poll's snapshot shows first completed at go from empty to set, and never on a load: a reload, and a Complete again after
// an un-win, show only the resting Complete. The live region says Complete each time a snapshot shows it become
// Complete, after the game of the Won that completed it (#439). The Owner acts through the API; the default `page` is the signed-out Viewer. C05's rain is the only one that
// starts above the viewport (`countRain`).

// The poll asks every 5 s (#173); a change shows within one interval and the answer's time.
const POLL_WAIT_MS = 5_000 + 5_000;
const COMPLETE_SENTENCE = "Complete. Every Challenge Won!";

test("a Viewer sees the first Complete celebrated once, not on reload and not after an un-win", async ({ ownerPage, page }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Watched to the end",
    challenges: [
      { game: "Speedrun" },
      { game: "Boss Rush" },
    ],
  });
  const [first, last] = winnie.challengeIds as [string, string];
  const won = (id: string, status: "won" | "todo") => ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${id}`, { status });
  await won(first, "won");

  await visit(page, sharePath(winnie));
  const card = page.getByRole("region", { name: "Winnie Complete" });
  const liveRegion = page.locator("[data-live-region]");
  await expect(page.getByText("1 / 2 won · 50%")).toBeVisible();
  await expect(card).toHaveCount(0);

  const rain = await countRain(page);
  await won(last, "won");
  await expect(card).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect.poll(rain).toBeGreaterThan(0);
  await expect(liveRegion).toHaveText(`Boss Rush won. ${COMPLETE_SENTENCE}`);

  // A load of the Complete Winnie shows the resting state only.
  await page.reload();
  await expect(card).toBeVisible();
  const rainAfterReload = await countRain(page);
  // There is no event for "nothing happened": C05 would rain well inside this wait.
  await page.waitForTimeout(1500);
  expect(await rainAfterReload()).toBe(0);
  await expect(liveRegion).toHaveText("");

  // An un-win takes Complete away; Complete again is announced, and not celebrated.
  await won(last, "todo");
  await expect(card).toHaveCount(0, { timeout: POLL_WAIT_MS });
  const rainAgain = await countRain(page);
  await won(last, "won");
  await expect(card).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(liveRegion).toHaveText(`Boss Rush won. ${COMPLETE_SENTENCE}`);
  await page.waitForTimeout(1500);
  expect(await rainAgain()).toBe(0);
});

test("with reduced motion, the first Complete shows the resting state with no rain and is still announced", async ({ ownerPage, page }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Quietly done",
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, sharePath(winnie));
  const card = page.getByRole("region", { name: "Winnie Complete" });

  const rain = await countRain(page);
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "won" });
  await expect(card).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(page.locator("[data-live-region]")).toHaveText(`Speedrun won. ${COMPLETE_SENTENCE}`);
  await page.waitForTimeout(1500);
  expect(await rain()).toBe(0);
  expect(await card.evaluate(el => el.getAnimations().length)).toBe(0);
});
