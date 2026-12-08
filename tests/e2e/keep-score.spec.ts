import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// 1.6.0 – Keep score (spec #603), its one e2e spec. Losses (#619): an Owner switches on Track losses in the Winnie
// settings, records a Loss on a Challenge, takes it back with the toast's Undo, records it again, and the Loss is stored.

test("an Owner switches on Track losses, records a Loss, undoes it and records it again", async ({ ownerPage: page }) => {
  const winnie = await seedWinnie(page.request, {
    name: "Kitty vs. the world",
    challenges: [
      { game: "Elden Ring" },
    ],
  });
  await visit(page, "/");
  await expect(page.getByRole("button", { name: /Record a loss for Elden Ring/ })).toHaveCount(0);

  await page.getByRole("button", { name: "More Winnie options" }).click();
  await page.getByRole("menuitem", { name: "Winnie settings…" }).click();
  const dialog = page.getByRole("dialog", { name: "Winnie settings" });
  await dialog.getByRole("switch", { name: "Track losses" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Saved.");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toHaveCount(0);

  const counter = page.getByRole("button", { name: /Record a loss for Elden Ring\.$/ });
  await expect(counter).toHaveAccessibleName("0 losses. Record a loss for Elden Ring.");

  await counter.click();
  await expect(counter).toHaveAccessibleName("1 loss. Record a loss for Elden Ring.");
  await expect(page.locator("[data-live-region]")).toHaveText("Loss recorded for Elden Ring. 1 so far.");
  const toast = page.getByRole("status").filter({ hasText: "Loss recorded. Elden Ring is at 1. It happens." });
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(counter).toHaveAccessibleName("0 losses. Record a loss for Elden Ring.");
  await expect(page.locator("[data-live-region]")).toHaveText("Loss taken back. Elden Ring is at 0.");

  await counter.click();
  await expect(counter).toHaveAccessibleName("1 loss. Record a loss for Elden Ring.");
  await expect.poll(async () => (await ownerRequest<{ challenges: { losses: number }[] }>(page.request, "GET", `/api/winnies/${winnie.id}`)).challenges[0]!.losses).toBe(1);

  // A reload shows it as stored.
  await visit(page, "/");
  await expect(page.getByRole("button", { name: "1 loss. Record a loss for Elden Ring." })).toBeVisible();
});
