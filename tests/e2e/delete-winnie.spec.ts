import type { Page } from "@playwright/test";
import type { ChallengeInput } from "../support/owner-api";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The Delete Winnie modal (#400): its body names the Challenges that go with the Winnie, and a failed delete removes
// nothing and offers Try again. Deleting one for real is in owner-journey.spec.ts.

const NAME = "Kitty vs. the world";
const ERROR = "Couldn’t delete this Winnie. Nothing was removed. Check your connection and try again.";

/**
 * Seeds the Owner's one Winnie, opens the Workspace and the Delete Winnie modal from the Winnie's menu.
 * @param page the Owner's page
 * @param challenges the Winnie's Challenges
 * @returns the modal
 */
async function openDelete(page: Page, challenges: ChallengeInput[]) {
  await seedWinnie(page.request, { name: NAME, challenges });
  await visit(page, "/");
  await page.getByRole("button", { name: "More Winnie options" }).click();
  await page.getByRole("menuitem", { name: "Delete Winnie" }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${NAME}?` });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("with no Challenges the body only says it cannot be undone", async ({ ownerPage }) => {
  const dialog = await openDelete(ownerPage, []);
  await expect(dialog).toContainText("This cannot be undone.");
  await expect(dialog).not.toContainText("This also deletes");
});

test("with several Challenges the body names how many go with it", async ({ ownerPage }) => {
  const dialog = await openDelete(ownerPage, [
    { game: "Elden Ring" },
    { game: "Celeste" },
    { game: "Hades" },
  ]);
  await expect(dialog).toContainText("This also deletes its 3 Challenges. This cannot be undone.");
});

test("a failed delete keeps the Winnie and the modal, and Try again deletes it", async ({ ownerPage }) => {
  // The first DELETE fails on the network; the next goes through.
  let deletes = 0;
  await ownerPage.route("**/api/winnies/*", async (route) => {
    if (route.request().method() !== "DELETE") {
      await route.fallback();
      return;
    }
    deletes++;
    if (deletes === 1)
      await route.abort("internetdisconnected");
    else
      await route.continue();
  });

  const dialog = await openDelete(ownerPage, [
    { game: "Elden Ring" },
  ]);
  await dialog.getByRole("button", { name: "Delete Winnie" }).click();

  await expect(dialog.getByRole("alert")).toHaveText(ERROR);
  const retry = dialog.getByRole("button", { name: "Try again" });
  await expect(retry).toBeFocused();
  await expect(dialog.getByRole("button", { name: "Delete Winnie" })).toHaveCount(0);
  // Nothing was removed: the Winnie is still the Workspace's, behind the modal.
  await expect(ownerPage.getByRole("heading", {
    level: 1,
    name: NAME,
    exact: true,
    includeHidden: true,
  })).toHaveCount(1);

  await retry.click();
  await expect(dialog).toBeHidden();
  expect(deletes).toBe(2);
  await expect(ownerPage.getByRole("status").filter({ hasText: `Deleted ${NAME}.` })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toHaveCount(0);

  // Gone on the server too.
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toHaveCount(0);
});

test("the modal closes after the delete also when the Winnie it falls back to fails to load", async ({ ownerPage }) => {
  const other = await seedWinnie(ownerPage.request, { name: "Cozy Sunday" });
  const dialog = await openDelete(ownerPage, []);
  // The delete goes through; the load of the Winnie the Workspace falls back to does not.
  await ownerPage.route(`**/api/winnies/${other.id}`, route => route.request().method() === "GET"
    ? route.fulfill({
        status: 500,
        json: { message: "down" },
      })
    : route.fallback());

  await dialog.getByRole("button", { name: "Delete Winnie" }).click();

  await expect(dialog).toBeHidden();
  await expect(ownerPage.getByRole("status").filter({ hasText: `Deleted ${NAME}.` })).toBeVisible();
  await expect(ownerPage.getByRole("alert").filter({ hasText: "down" })).toBeVisible();
});
