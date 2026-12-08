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

// The Discord notifications (#623): a webhook kept under Advanced settings is stored with the new Winnie, and the Winnie
// settings show it masked by its last four characters and save its switches. Nothing here posts to Discord.
test("a Discord webhook kept under Advanced settings is stored with the new Winnie and shown masked", async ({ ownerPage }) => {
  const webhook = `https://discord.com/api/webhooks/118912345678901234/${"a".repeat(60)}Xk3Q`;
  await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");

  await ownerPage.getByRole("button", { name: "Create Winnie" }).click();
  const create = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  await create.getByRole("textbox", { name: "Winnie name" }).fill("Posts to Discord");
  await create.getByRole("button", { name: "Advanced settings" }).click();
  await create.getByRole("textbox", { name: "Webhook URL" }).fill(webhook);
  await create.getByRole("textbox", { name: "Webhook URL" }).press("Enter");
  await expect(create.getByText(/••••••Xk3Q$/)).toBeVisible();
  await create.getByRole("switch", { name: "A Challenge is Won" }).click();
  await create.getByRole("button", { name: "Create Winnie" }).click();
  await expect(create).toHaveCount(0);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Posts to Discord" })).toBeVisible();

  let dialog = await openWinnieSettings(ownerPage);
  await expect(dialog.getByText(/••••••Xk3Q$/)).toBeVisible();
  await expect(dialog).not.toContainText(webhook);
  await expect(dialog.getByRole("switch", { name: "A Challenge is Won" })).toHaveAttribute("aria-checked", "true");
  const complete = dialog.getByRole("switch", { name: "The Winnie is Complete" });
  await expect(complete).toHaveAttribute("aria-checked", "false");
  await complete.click();
  await expect(complete).toHaveAttribute("aria-checked", "true");

  // Held after a reload.
  await dialog.getByRole("button", { name: "Done" }).click();
  await visit(ownerPage, "/");
  dialog = await openWinnieSettings(ownerPage);
  await expect(dialog.getByRole("switch", { name: "The Winnie is Complete" })).toHaveAttribute("aria-checked", "true");
});
