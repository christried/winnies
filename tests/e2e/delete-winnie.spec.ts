import type { Page } from "@playwright/test";
import type { ChallengeInput } from "../support/owner-api";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { hold, holdHint } from "./support/hold";

// The Delete Winnie modal (#400): its body names the Challenges that go with the Winnie, and a failed delete removes
// nothing and offers Try again. Deleting one for real is in owner-journey.spec.ts. Its confirm is held, not clicked (#507).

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
  await hold(dialog.getByRole("button", { name: "Delete Winnie" }));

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

  // Try again repeats the delete, so it is held too.
  await expect(retry).toHaveAccessibleName("Try again, hold to confirm");
  await hold(retry);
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

  await hold(dialog.getByRole("button", { name: "Delete Winnie" }));

  await expect(dialog).toBeHidden();
  await expect(ownerPage.getByRole("status").filter({ hasText: `Deleted ${NAME}.` })).toBeVisible();
  await expect(ownerPage.getByRole("alert").filter({ hasText: "down" })).toBeVisible();
});

test("a click on the confirm deletes nothing and says to hold it", async ({ ownerPage }) => {
  let deletes = 0;
  await ownerPage.route("**/api/winnies/*", async (route) => {
    if (route.request().method() === "DELETE")
      deletes++;
    await route.fallback();
  });
  const dialog = await openDelete(ownerPage, []);
  const confirm = dialog.getByRole("button", { name: "Delete Winnie" });
  await expect(confirm).toHaveAccessibleName("Delete Winnie, hold to confirm");

  await confirm.click();
  await expect(holdHint(dialog)).toBeVisible();
  // A negative cannot be awaited: past the hold, a click that was going to delete has deleted.
  await ownerPage.waitForTimeout(1500);
  expect(deletes).toBe(0);
  await expect(dialog).toBeVisible();
  await expect(confirm).not.toHaveAttribute("aria-busy", "true");
});

test("letting go of the confirm early deletes nothing", async ({ ownerPage }) => {
  let deletes = 0;
  await ownerPage.route("**/api/winnies/*", async (route) => {
    if (route.request().method() === "DELETE")
      deletes++;
    await route.fallback();
  });
  const dialog = await openDelete(ownerPage, []);
  const confirm = dialog.getByRole("button", { name: "Delete Winnie" });
  await confirm.hover();
  await ownerPage.mouse.down();
  await ownerPage.waitForTimeout(400);
  await ownerPage.mouse.up();
  await expect(holdHint(dialog)).toBeVisible();
  await ownerPage.waitForTimeout(1500);
  expect(deletes).toBe(0);
  await expect(dialog).toBeVisible();
});

for (const how of ["mouse", "Space", "Enter"] as const) {
  test(`holding the confirm (${how}) for a second deletes the Winnie, busy first, with the toast`, async ({ ownerPage }) => {
    const dialog = await openDelete(ownerPage, [
      { game: "Elden Ring" },
    ]);
    await hold(dialog.getByRole("button", { name: "Delete Winnie" }), how);

    await expect(dialog).toBeHidden();
    await expect(ownerPage.getByRole("status").filter({ hasText: `Deleted ${NAME}.` })).toBeVisible();
    await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toHaveCount(0);
    await visit(ownerPage, "/");
    await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toHaveCount(0);
  });
}
