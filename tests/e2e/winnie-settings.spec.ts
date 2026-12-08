import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The Winnie settings (#618): Track losses, set under Advanced settings when a Winnie is created, and afterwards in the
// Winnie settings dialog of the Winnie's menu, where each change saves on its own and holds after a reload.

const NAME = "Kitty vs. the world";

/**
 * Opens the Winnie settings dialog from the summary's menu.
 * @param page the Owner's page
 * @returns the dialog
 */
async function openWinnieSettings(page: Page) {
  await page.getByRole("button", { name: "More Winnie options" }).click();
  await page.getByRole("menuitem", { name: "Winnie settings…" }).click();
  return page.getByRole("dialog", { name: "Winnie settings" });
}

test("switching Track losses in the Winnie settings saves at once and holds after a reload", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");

  let dialog = await openWinnieSettings(ownerPage);
  let trackLosses = dialog.getByRole("switch", { name: "Track losses" });
  await expect(trackLosses).toBeFocused();
  await expect(trackLosses).toHaveAttribute("aria-checked", "false");

  await trackLosses.press("Space");
  await expect(trackLosses).toHaveAttribute("aria-checked", "true");
  await expect(dialog.getByRole("status")).toHaveText("Saved.");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toHaveCount(0);

  // Stored: the Winnie reads it, and so does a reload.
  expect(await ownerRequest<{ trackLosses: boolean }>(ownerPage.request, "GET", `/api/winnies/${winnie.id}`)).toMatchObject({ trackLosses: true });
  await visit(ownerPage, "/");
  dialog = await openWinnieSettings(ownerPage);
  trackLosses = dialog.getByRole("switch", { name: "Track losses" });
  await expect(trackLosses).toHaveAttribute("aria-checked", "true");
});

test("Track losses set under Advanced settings is stored with the new Winnie", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");

  await ownerPage.getByRole("button", { name: "Create Winnie" }).click();
  const create = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  await create.getByRole("textbox", { name: "Winnie name" }).fill("Losses count");
  const advanced = create.getByRole("button", { name: "Advanced settings" });
  await expect(advanced).toHaveAttribute("aria-expanded", "false");
  await advanced.click();
  await create.getByRole("switch", { name: "Track losses" }).click();
  await create.getByRole("button", { name: "Create Winnie" }).click();
  await expect(create).toHaveCount(0);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Losses count" })).toBeVisible();

  const dialog = await openWinnieSettings(ownerPage);
  await expect(dialog.getByRole("switch", { name: "Track losses" })).toHaveAttribute("aria-checked", "true");
});
