import type { Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// Reordering in the built app: a row dragged by its grip lands in the slot and the order is stored (#421), the keyboard
// picks a row up, moves and drops it from its grip (#422), and a save that fails puts the row back with the sticky toast. The slot, the clamp inside a Group and the
// look of the drag are pinned by the unit tests and the stories.

const GAMES = ["Celeste", "Hades", "Cuphead"];

/**
 * The games of the Workspace's rows, from the top.
 * @param page the Owner's page
 * @returns the rows' games
 */
async function gamesOf(page: Page): Promise<string[]> {
  const names = await page.getByRole("button", { name: /^Drag to reorder, / }).evaluateAll(grips => grips.map(grip => grip.getAttribute("aria-label") ?? ""));
  return names.map(name => name.replace("Drag to reorder, ", ""));
}

/**
 * Drags a game's row by its grip, with the mouse, until its grip is where another row's is.
 * @param page the Owner's page
 * @param game the row to move
 * @param onto the game whose place it takes
 */
async function dragOnto(page: Page, game: string, onto: string) {
  const grip = page.getByRole("button", { name: `Drag to reorder, ${game}` });
  // The grip shows once its row is hovered.
  // The game's own text, not its tooltip's (#427).
  await page.locator("li [data-name]").getByText(game, { exact: true }).hover();
  await expect(grip).toBeVisible();
  const from = (await grip.boundingBox())!;
  const to = (await page.getByRole("button", { name: `Drag to reorder, ${onto}` }).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
}

test("a row dragged by its grip lands in the slot, and the order holds after a reload", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: GAMES.map(game => ({ game })),
  });
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);

  const saved = ownerPage.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  await dragOnto(ownerPage, "Celeste", "Cuphead");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Cuphead", "Celeste"]);
  await saved;

  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Cuphead", "Celeste"]);
});

test("the keyboard picks a row up, moves and drops it, and the order holds after a reload", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: GAMES.map(game => ({ game })),
  });
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);
  const live = ownerPage.locator("[data-live-region]");
  const grip = ownerPage.getByRole("button", { name: "Drag to reorder, Celeste" });

  // The grip is a Tab stop, in view once it holds the focus.
  await grip.focus();
  await expect(grip).toBeVisible();
  await ownerPage.keyboard.press("Space");
  await expect(live).toHaveText("Celeste picked up. Position 1 of 3 in Open. Arrow keys move it, Space drops it, Escape cancels.");
  await ownerPage.keyboard.press("ArrowUp");
  await expect(live).toHaveText("Top of Open. It can’t go higher.");

  // Escape puts it back.
  await ownerPage.keyboard.press("ArrowDown");
  await expect(live).toHaveText("Celeste, position 2 of 3.");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Celeste", "Cuphead"]);
  await ownerPage.keyboard.press("Escape");
  await expect(live).toHaveText("Reorder cancelled. Celeste is back at position 1.");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);

  // Picked up again, two places down and dropped: saved, the focus still on the grip.
  await ownerPage.keyboard.press("Enter");
  await ownerPage.keyboard.press("ArrowDown");
  await expect(live).toHaveText("Celeste, position 2 of 3.");
  await ownerPage.keyboard.press("ArrowDown");
  await expect(live).toHaveText("Celeste, position 3 of 3.");
  const saved = ownerPage.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  await ownerPage.keyboard.press("Space");
  await expect(live).toHaveText("Celeste dropped at position 3 of 3.");
  await saved;
  await expect(grip).toBeFocused();
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Cuphead", "Celeste"]);

  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Cuphead", "Celeste"]);
});

test("a save that fails puts the row back and says so in a sticky toast", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: GAMES.map(game => ({ game })),
  });
  await ownerPage.route("**/api/winnies/*/reorder", route => route.abort());
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);

  await dragOnto(ownerPage, "Cuphead", "Celeste");

  const toast = ownerPage.getByRole("alert").filter({ hasText: "Couldn’t save the new order. It’s back where it was." });
  await expect(toast).toBeVisible();
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);

  // Nothing was stored, and the toast stays until it is sent away.
  await ownerPage.unroute("**/api/winnies/*/reorder");
  await expect(toast.getByRole("button", { name: "Dismiss" })).toBeVisible();
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);
});

test("picking a row up closes the open edit card without saving it", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: GAMES.map(game => ({ game })),
  });
  await visit(ownerPage, "/");

  await ownerPage.locator("li [data-name]", { hasText: "Celeste" }).click();
  const card = ownerPage.getByRole("group", { name: "Edit Challenge" });
  await card.getByRole("textbox", { name: "Game" }).fill("Celeste B-Sides");

  await dragOnto(ownerPage, "Hades", "Cuphead");

  await expect(card).toHaveCount(0);
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Celeste", "Cuphead", "Hades"]);
});
