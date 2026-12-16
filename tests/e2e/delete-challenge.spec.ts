import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { hold } from "./support/hold";
import { answered } from "./support/rows";

// Delete Challenge in the built app (#423): a row's Delete always asks first, and the focus keeps its place after a
// delete. Its confirm is held for a second (spec #165, D45). The modal's busy and error states and the choice of its body are pinned in its component tests and the unit tests of
// `app/utils/delete-challenge.ts`.

/**
 * Picks Delete in a row's menu.
 * @param page the Owner's page
 * @param game the row's game
 * @returns the modal
 */
async function askDelete(page: Page, game: string) {
  await page.getByRole("button", { name: `More options for ${game}` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${game}?` });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("Delete asks first, Cancel keeps the Challenge, and after a delete the focus moves to the next, the previous or the add row", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Delete test Winnie",
    challenges: [
      { game: "Cuphead", spec: "Expert", target: 19 },
      { game: "Celeste" },
      { game: "Hades" },
    ],
  });
  await visit(ownerPage, "/");
  const names = ownerPage.locator("li [data-name]");
  await expect(names).toHaveText(["Cuphead", "Celeste", "Hades"]);

  // Cancel changes nothing.
  let dialog = await askDelete(ownerPage, "Celeste");
  await expect(dialog).toContainText("Its timer goes with it. This cannot be undone.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(names).toHaveText(["Cuphead", "Celeste", "Hades"]);

  // A click is too short: it deletes nothing. A hold takes the row away, also after a reload, and the focus goes to the
  // next row's menu button. The row leaves before the server answered (#524), so the reload waits for the answer.
  dialog = await askDelete(ownerPage, "Celeste");
  await dialog.getByRole("button", { name: "Delete Challenge" }).click();
  await expect(dialog.getByText("Hold to confirm")).toBeVisible();
  await expect(dialog).toBeVisible();
  await expect(names).toHaveText(["Cuphead", "Celeste", "Hades"]);
  const celesteDeleted = answered(ownerPage, "deleteChallenge");
  await hold(dialog.getByRole("button", { name: "Delete Challenge" }));
  await expect(dialog).toBeHidden();
  await expect(names).toHaveText(["Cuphead", "Hades"]);
  await expect(ownerPage.getByRole("button", { name: "More options for Hades" })).toBeFocused();
  expect((await celesteDeleted).ok()).toBe(true);
  await visit(ownerPage, "/");
  await expect(names).toHaveText(["Cuphead", "Hades"]);

  // The last row's delete gives the focus to the previous row.
  dialog = await askDelete(ownerPage, "Hades");
  await hold(dialog.getByRole("button", { name: "Delete Challenge" }));
  await expect(names).toHaveText(["Cuphead"]);
  await expect(ownerPage.getByRole("button", { name: "More options for Cuphead" })).toBeFocused();

  // With a Counter the body names it; the only row's delete gives the focus to the add row.
  dialog = await askDelete(ownerPage, "Cuphead");
  await expect(dialog).toContainText("Its timer and Counter go with it. This cannot be undone.");
  await hold(dialog.getByRole("button", { name: "Delete Challenge" }));
  await expect(names).toHaveCount(0);
  await expect(ownerPage.getByRole("combobox", { name: "Game" })).toBeFocused();
});

test("deleting the last Open Challenge while a Won one remains asks to Delete and complete, and completes the Winnie", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Delete and complete Winnie",
    challenges: [
      { game: "Speedrun" },
      { game: "Hades" },
    ],
  });
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[1]}`, { status: "won" });
  await visit(ownerPage, "/");

  const dialog = await askDelete(ownerPage, "Speedrun");
  await expect(dialog).toContainText(
    "It’s the last Challenge left to win, so Delete and complete Winnie becomes Complete and the Total Timer stops. "
    + "Its timer goes with it. This cannot be undone.",
  );
  const deleted = answered(ownerPage, "deleteChallenge");
  await hold(dialog.getByRole("button", { name: "Delete and complete" }));

  // The response to the Owner's own delete sets the first completed at, so the Workspace celebrates it.
  expect(await (await deleted).json()).toMatchObject({ firstCompletedNow: true });
  await expect(dialog).toBeHidden();
  await expect(ownerPage.locator("li [data-name]")).toHaveText(["Hades"]);
  await expect(ownerPage.locator("[data-hero]").getByRole("timer", { name: "Total Timer" })).toHaveText(/, complete$/);
  await expect(ownerPage.getByRole("button", { name: "More options for Hades" })).toBeFocused();
});
