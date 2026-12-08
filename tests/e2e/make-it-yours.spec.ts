import { seedWinnie } from "../support/owner-api";
import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { hold } from "./support/hold";
import { seedSpeedrunWinnie } from "./support/winnies";

// 1.5.0 – Make it yours (spec #602), kept small: what only a browser on the real app shows.

test("an old Share Link and its Overlay land on the new addresses", async ({ page, ownerPage }) => {
  // A Share Link from before 1.5.0 (ADR 0009, #610), as it sits in a chat's history and in OBS.
  const winnie = await seedSpeedrunWinnie(ownerPage, "Kitty vs the World");
  const old = `/shared/${winnie.shareSlug}`;
  expect(sharePath(winnie)).toBe(`/s/kitty-vs-the-world-${winnie.shareCode}`);

  await visit(page, old);

  await expect(page).toHaveURL(sharePath(winnie));
  await expect(page.getByText("Kitty vs the World", { exact: true })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Speedrun" })).toBeVisible();

  await visit(page, `${old}/overlay`);

  await expect(page).toHaveURL(overlayPath(winnie));
  await expect(page.locator("[data-overlay-card]")).toContainText("Speedrun");
});

test("an Owner changes their Display name on the Profile and the account menu shows it at once", async ({ owner, ownerPage }) => {
  await visit(ownerPage, "/profile");
  const part = ownerPage.getByRole("region", { name: "Display name" });
  const field = part.getByRole("textbox", { name: "Display name" });
  await expect(field).toHaveValue(owner.user.name);

  await field.fill("  Kitty vs. the world  ");
  await field.press("Enter");

  await expect(part.getByRole("status")).toHaveText("Display name saved.");
  await expect(field).toHaveValue("Kitty vs. the world");
  const nav = ownerPage.getByRole("navigation", { name: "Main" });
  await nav.getByRole("button", { name: "Account, Kitty vs. the world" }).click();
  await expect(ownerPage.getByRole("menu", { name: "Account, Kitty vs. the world" })).toBeVisible();

  // And it stays after a reload, from the session.
  await ownerPage.reload();
  await expect(nav.getByRole("button", { name: "Account, Kitty vs. the world" })).toBeVisible();
});

test("an Owner deletes their account on the Profile and lands signed out on the Landing, where their Share Link shows Gone", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Mine",
    challenges: [
      { game: "Celeste" },
    ],
  });
  await seedWinnie(ownerPage.request, { name: "Also mine" });
  await visit(ownerPage, "/profile");

  await ownerPage.getByRole("region", { name: "Delete account" }).getByRole("button", { name: "Delete account" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Delete your account?" });
  await expect(dialog).toContainText("This also deletes your 2 Winnies and their Challenges.");
  await hold(dialog.getByRole("button", { name: /Delete account/ }));

  await expect(ownerPage).toHaveURL(/\/$/);
  await expect(ownerPage.getByRole("status").filter({ hasText: "Your account is deleted." })).toBeVisible();
  await expect(ownerPage.getByRole("banner").getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  // Still signed out after a reload, and the toast does not come back.
  await ownerPage.reload();
  await expect(ownerPage.getByRole("banner").getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(ownerPage.getByText("Your account is deleted.")).toHaveCount(0);

  await visit(page, sharePath(winnie));
  await expect(page.getByRole("heading", { name: "This Winnie doesn’t exist (anymore)." })).toBeVisible();
});
