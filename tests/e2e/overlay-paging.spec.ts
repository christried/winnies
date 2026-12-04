import type { Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The Overlay's pages (#448, #174): five Challenges per page in the Workspace's order, no dots and no rotation for one
// page, a flip every 10 s for more. One real rotation is waited out here; every other rule of the pages is a unit test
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

  await visit(page, `/shared/${winnie.shareSlug}/overlay`);

  await expect(games(page)).toHaveText([
    "Game 1",
    "Game 2",
    "Game 3",
    "Game 4",
    "Game 5",
  ]);
  await expect(page.locator("[data-page-dots]")).toHaveCount(0);
});

test("a Winnie with 8 Challenges shows two dots and flips to its second page after 10 s", async ({ page, ownerPage }) => {
  test.slow();
  const winnie = await seedGames(ownerPage, "Two pages test Winnie", 8);

  await visit(page, `/shared/${winnie.shareSlug}/overlay`);

  await expect(games(page)).toHaveText([
    "Game 1",
    "Game 2",
    "Game 3",
    "Game 4",
    "Game 5",
  ]);
  const dots = page.locator("[data-page-dots] [data-dot]");
  await expect(dots).toHaveCount(2);
  await expect(dots.nth(0)).toHaveAttribute("data-dot-active");
  const shown = Date.now();

  await expect(games(page)).toHaveText(["Game 6", "Game 7", "Game 8"], { timeout: 15_000 });
  await expect(dots.nth(1)).toHaveAttribute("data-dot-active");
  // Not early: page 1 has its 10 s from the card's hydration, a moment before `shown`, which the checks above took.
  expect(Date.now() - shown).toBeGreaterThan(7000);
});
