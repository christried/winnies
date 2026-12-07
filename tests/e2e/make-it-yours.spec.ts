import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { seedSpeedrunWinnie } from "./support/winnies";

// 1.5.0 – Make it yours (spec #602): one test per part of the Release that needs the whole app in a browser.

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
