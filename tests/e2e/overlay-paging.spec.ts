import type { Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { overlayPath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Overlay's pages (#448, #174, #504): at most five Challenges per page, dealt evenly in the Workspace's order, no
// dots and no rotation for one page, a flip every 10 s for more, the card one height on every page. One real rotation is waited out here; every other rule of the pages is a unit test
// of `app/utils/overlay-paging.ts`, and the flip's look is the stories'.

test.use({
  viewport: { width: 1920, height: 1080 },
});

/**
 * Seeds a Winnie of open Challenges named "Game 1", "Game 2" and so on, in that order.
 * @param page the Owner's page
 * @param name the Winnie's name
 * @param count how many Challenges
 * @returns the seeded Winnie
 */
function seedGames(page: Page, name: string, count: number) {
  return seedWinnie(page.request, {
    name,
    challenges: Array.from({ length: count }, (_, i) => ({ game: `Game ${i + 1}` })),
  });
}

/**
 * The games of the rows on show.
 * @param page the Overlay
 * @returns a locator of their games
 */
function games(page: Page) {
  return page.getByRole("listitem").locator("[data-game]");
}

test("a Winnie with 5 Challenges shows one page, with no dots and no rotation", async ({ page, ownerPage }) => {
  const winnie = await seedGames(ownerPage, "One page test Winnie", 5);

  await visit(page, overlayPath(winnie));

  await expect(games(page)).toHaveText([
    "Game 1",
    "Game 2",
    "Game 3",
    "Game 4",
    "Game 5",
  ]);
  await expect(page.locator("[data-page-dots]")).toHaveCount(0);
});

test("a Winnie with 7 Challenges pages them as 4 and 3, flips after 10 s and keeps the card's height", async ({ page, ownerPage }) => {
  test.slow();
  const winnie = await seedGames(ownerPage, "Two pages test Winnie", 7);

  await visit(page, overlayPath(winnie));

  await expect(games(page)).toHaveText([
    "Game 1",
    "Game 2",
    "Game 3",
    "Game 4",
  ]);
  const dots = page.locator("[data-page-dots] [data-dot]");
  await expect(dots).toHaveCount(2);
  await expect(dots.nth(0)).toHaveAttribute("data-dot-active");
  const shown = Date.now();
  const card = page.locator("[data-overlay-card]");
  const height = (await card.boundingBox())!.height;

  await expect(games(page)).toHaveText(["Game 5", "Game 6", "Game 7"], { timeout: 15_000 });
  await expect(dots.nth(1)).toHaveAttribute("data-dot-active");
  // Not early: page 1 has its 10 s from the card's hydration, a moment before `shown`, which the checks above took.
  expect(Date.now() - shown).toBeGreaterThan(7000);
  // One height on every page: the page of 3 keeps the free room of its fourth row.
  await expect.poll(async () => (await card.boundingBox())!.height).toBe(height);
});
