import type { Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// A row moves to its place in its new Group when it is won, un-won, pinned or unpinned (#420), in the built app: the
// place is the stored position inside the Group, the focus follows the row after a Won, and a Won is announced with
// the progress and shows no toast.

/**
 * The games of the Challenge rows, top to bottom.
 * @param page the Owner's page
 * @returns the games in the list's order
 */
function order(page: Page) {
  return page.locator("[data-row] [data-name]").allTextContents();
}

test("a row travels to its Group on a Won, an un-win, a pin and an unpin, and the focus follows a Won", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Travel",
    challenges: [
      { game: "Celeste" },
      { game: "Hades" },
      { game: "Tetris" },
    ],
  });
  await visit(ownerPage, "/");
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Hades", "Tetris"]);

  // A Won from the keyboard: the row sinks to the Won Group and the focus goes with it.
  await ownerPage.getByRole("switch", { name: "Mark Won, Celeste" }).focus();
  await ownerPage.keyboard.press("Space");
  const won = ownerPage.getByRole("switch", { name: "Won · undo, Celeste" });
  await expect(won).toBeVisible();
  await expect.poll(() => order(ownerPage)).toEqual(["Hades", "Tetris", "Celeste"]);
  await expect(won).toBeFocused();
  await expect(ownerPage.locator("[data-live-region]")).toHaveText("Celeste Won. 1 / 3 won.");
  await expect(ownerPage.getByRole("region", { name: "Notifications" }).getByRole("status")).toHaveCount(0);

  // A pin lifts the row to the Pinned Group.
  await ownerPage.getByRole("button", { name: "More options for Tetris" }).click();
  await ownerPage.getByRole("menuitem", { name: "Pin" }).click();
  await expect.poll(() => order(ownerPage)).toEqual(["Tetris", "Hades", "Celeste"]);

  // Un-won, the row goes back above Hades, its stored place among the Open rows.
  await won.click();
  await expect(ownerPage.getByRole("switch", { name: "Mark Won, Celeste" })).toBeVisible();
  await expect.poll(() => order(ownerPage)).toEqual(["Tetris", "Celeste", "Hades"]);

  // Unpinned, it goes back below them, before the server answered (#522).
  await ownerPage.getByRole("button", { name: "More options for Tetris" }).click();
  const unpinned = ownerPage.waitForResponse(response => response.request().method() === "PATCH"
    && response.request().postDataJSON()?.pinned === false && response.ok());
  await ownerPage.getByRole("menuitem", { name: "Unpin" }).click();
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Hades", "Tetris"]);

  // The order is the stored one: once the unpin is saved, a reload shows the same list.
  await unpinned;
  await ownerPage.reload();
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Hades", "Tetris"]);
});
