import type { Page, Route } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { winAnswered } from "./support/rows";

// A Won shows the moment the win toggle is pressed (#521, spec #517), in the built app: the row reads Won and sits in
// the Won Group while the request is still on its way, and a Won the server refuses goes back to Open in its place with
// the error toast.

/**
 * The games of the Challenge rows, top to bottom.
 * @param page the Owner's page
 * @returns the games in the list's order
 */
function order(page: Page) {
  return page.locator("[data-row] [data-name]").allTextContents();
}

/**
 * Holds the Won's request back until the test lets it go.
 * @param page the Owner's page
 * @returns `held`, which resolves with the request once the page has sent it and it waits
 */
async function holdWon(page: Page) {
  let arrived!: (route: Route) => void;
  const held = new Promise<Route>((resolve) => {
    arrived = resolve;
  });
  await page.route(/\/api\/challenges\/[^/]+$/, route => route.request().method() === "PATCH"
    ? arrived(route)
    : route.fallback());
  return { held };
}

/**
 * A Winnie of three Open Challenges, open in the Workspace.
 * @param page the Owner's page
 * @param name the Winnie's name
 */
async function openThree(page: Page, name: string) {
  await seedWinnie(page.request, {
    name,
    challenges: [
      { game: "Celeste" },
      { game: "Hades" },
      { game: "Tetris" },
    ],
  });
  await visit(page, "/");
  await expect.poll(() => order(page)).toEqual(["Celeste", "Hades", "Tetris"]);
}

test("with the Won request held back, the row is Won in the Won Group, and the progress follows", async ({ ownerPage }) => {
  await openThree(ownerPage, "Held back");
  const { held } = await holdWon(ownerPage);

  await ownerPage.getByRole("switch", { name: "Mark Won, Celeste" }).click();
  const route = await held;

  // The server has not answered: everything here is the page's own.
  await expect(ownerPage.getByRole("switch", { name: "Won · undo, Celeste" })).toBeVisible();
  await expect.poll(() => order(ownerPage)).toEqual(["Hades", "Tetris", "Celeste"]);
  await expect(ownerPage.getByText(/^1 \/ 3 won/)).toBeVisible();
  await expect(ownerPage.locator("[data-live-region]")).toHaveText("Celeste Won. 1 / 3 won.");

  // A second press while the Won is in flight does nothing.
  await ownerPage.getByRole("switch", { name: "Won · undo, Celeste" }).click();
  await expect(ownerPage.getByRole("switch", { name: "Won · undo, Celeste" })).toBeVisible();

  const answered = winAnswered(ownerPage);
  await route.continue();
  await answered;
  await expect(ownerPage.getByRole("switch", { name: "Won · undo, Celeste" })).toBeVisible();
  await expect(ownerPage.getByRole("region", { name: "Notifications" }).getByRole("alert")).toHaveCount(0);

  // The Won is the server's too.
  await ownerPage.unroute(/\/api\/challenges\/[^/]+$/);
  await ownerPage.reload();
  await expect.poll(() => order(ownerPage)).toEqual(["Hades", "Tetris", "Celeste"]);
});

test("with the Won request failing, the row is Open again in its place and the toast shows", async ({ ownerPage }) => {
  await openThree(ownerPage, "Refused");
  const { held } = await holdWon(ownerPage);

  await ownerPage.getByRole("switch", { name: "Mark Won, Hades" }).click();
  const route = await held;
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Tetris", "Hades"]);

  await route.fulfill({
    status: 500,
    json: { statusCode: 500, message: "The challenge could not be updated." },
  });

  await expect(ownerPage.getByRole("switch", { name: "Mark Won, Hades" })).toBeVisible();
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Hades", "Tetris"]);
  await expect(ownerPage.getByText(/^0 \/ 3 won/)).toBeVisible();
  const toasts = ownerPage.getByRole("region", { name: "Notifications" }).getByRole("alert");
  await expect(toasts).toHaveCount(1);
  await expect(toasts).toHaveText(/The challenge could not be updated\./);

  // Nothing was saved.
  await ownerPage.unroute(/\/api\/challenges\/[^/]+$/);
  await ownerPage.reload();
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Hades", "Tetris"]);
  await expect(ownerPage.getByRole("switch", { name: "Mark Won, Hades" })).toBeVisible();
});
