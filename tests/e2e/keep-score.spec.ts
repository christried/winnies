import { ownerRequest, seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { unfold } from "./support/settings-groups";

// 1.6.0 – Keep score (spec #603), its one e2e spec. Losses (#619, #620): an Owner switches on Track losses in the Winnie
// settings, records a Loss on a Challenge, takes it back with the toast's Undo, records it again, and the Loss is stored.
// A signed-out Viewer who has the Shared View open meanwhile sees the Losses arrive with the poll, without a reload.

// One poll interval of #173 (5 s), plus the request, the render and a poll already in flight (see viewer.spec.ts).
const POLL_WAIT_MS = 10_000;

test("an Owner switches on Track losses, records a Loss, undoes it and records it again, and the Shared View shows it", async ({ page: viewer, ownerPage: page }) => {
  // Hydration, the setup calls, then up to two polls.
  test.setTimeout(60_000);
  const winnie = await seedWinnie(page.request, {
    name: "Kitty vs. the world",
    challenges: [
      { game: "Elden Ring" },
    ],
  });
  // The Viewer's browser asks for reduced motion: the change highlight stays until the next change (B01).
  await viewer.emulateMedia({ reducedMotion: "reduce" });
  await visit(viewer, sharePath(winnie));
  const sharedRow = viewer.getByRole("listitem").filter({ hasText: "Elden Ring" });
  await expect(sharedRow).toBeVisible();
  await expect(sharedRow.locator("[data-losses-pill]")).toHaveCount(0);

  await visit(page, "/");
  await expect(page.getByRole("button", { name: /Record a loss for Elden Ring/ })).toHaveCount(0);

  await page.getByRole("button", { name: "More Winnie options" }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  const dialog = page.getByRole("dialog", { name: "Winnie settings" });
  await (await unfold(dialog, "Losses")).getByRole("switch", { name: "Track losses" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Saved.");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toHaveCount(0);

  const counter = page.getByRole("button", { name: /Record a loss for Elden Ring\.$/ });
  await expect(counter).toHaveAccessibleName("0 losses. Record a loss for Elden Ring.");

  await counter.click();
  await expect(counter).toHaveAccessibleName("1 loss. Record a loss for Elden Ring.");
  await expect(page.locator("[data-live-region]")).toHaveText("Loss recorded for Elden Ring. 1 so far.");
  const toast = page.getByRole("status").filter({ hasText: "Loss recorded. Elden Ring is at 1 Loss." });
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(counter).toHaveAccessibleName("0 losses. Record a loss for Elden Ring.");
  await expect(page.locator("[data-live-region]")).toHaveText("Loss taken back. Elden Ring is at 0.");

  await counter.click();
  await expect(counter).toHaveAccessibleName("1 loss. Record a loss for Elden Ring.");
  await expect.poll(async () => (await ownerRequest<{ challenges: { losses: number }[] }>(page.request, "GET", `/api/winnies/${winnie.id}`)).challenges[0]!.losses).toBe(1);

  // The Viewer's Shared View shows it with the poll, never reloaded.
  await expect(sharedRow.locator("[data-losses-pill]")).toHaveText("1 loss", { timeout: POLL_WAIT_MS });

  // A reload shows it as stored.
  await visit(page, "/");
  await expect(page.getByRole("button", { name: "1 loss. Record a loss for Elden Ring." })).toBeVisible();
});
