import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { confirmDuplicate, copyNameField, duplicateDialogOf } from "./support/duplicate-winnie";
import { countRain } from "./support/particles";
import { answered } from "./support/rows";

// The Workspace celebrates a Winnie's first Complete only (#182): the response to the Owner's own action says
// whether it set the Winnie's first completed at. A Complete Winnie shows the Complete area (#424), with "Share the win"
// and "Run it again", in the add row's place. The celebration is the engine's Complete burst (C02, #425), whose rain
// tells it apart from a Won's own fountain.

test("completing a Winnie for the first time celebrates, a reload and completing it again after an un-win do not", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Once only",
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(ownerPage, "/");
  const rain = await countRain(ownerPage);
  const area = ownerPage.getByRole("region", { name: "Winnie Complete" });
  const row = ownerPage.getByRole("listitem").filter({ hasText: "Speedrun" });

  // The Won shows at once (#521): the reload waits until the server has taken it.
  const won = answered(ownerPage, "win");
  await row.getByRole("switch", { name: "Mark Won, Speedrun" }).click();
  await expect(area).toBeVisible();
  await expect.poll(rain).toBeGreaterThan(0);
  await won;

  // A load of the Complete Winnie is not its first Complete.
  await ownerPage.reload();
  await expect(area).toBeVisible();
  const rainAfterReload = await countRain(ownerPage);
  await ownerPage.waitForTimeout(1500);
  expect(await rainAfterReload()).toBe(0);

  const rainAgain = await countRain(ownerPage);
  // The un-win shows at once (#521), and a press on the toggle while it is in flight does nothing: wait for its answer.
  const unwon = answered(ownerPage, "win");
  await row.getByRole("switch", { name: "Won · undo, Speedrun" }).click();
  await expect(area).toHaveCount(0);
  await unwon;

  const wonAgain = answered(ownerPage, "win");
  await row.getByRole("switch", { name: "Mark Won, Speedrun" }).click();
  await wonAgain;
  await expect(area).toBeVisible();
  // There is no event for "nothing happened": a burst would rain well inside this wait.
  await ownerPage.waitForTimeout(1500);
  expect(await rainAgain()).toBe(0);
});

/**
 * A Winnie of two Challenges, both Won through the API after its Total Timer ran, so the Workspace opens on it Complete.
 * @param page the Owner's page
 * @param name the Winnie's name
 * @returns the seeded Winnie
 */
async function seedCompleteWinnie(page: Page, name: string) {
  const winnie = await seedWinnie(page.request, {
    name,
    challenges: [
      { game: "Speedrun" },
      { game: "Boss Rush" },
    ],
  });
  await ownerRequest(page.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  // A Total Timer stopped within its first second keeps no time and reads as Not started, not Paused: let it count one.
  await page.waitForTimeout(1500);
  for (const id of winnie.challengeIds)
    await ownerRequest(page.request, "PATCH", `/api/challenges/${id}`, { status: "won" });
  return winnie;
}

test("a Complete Winnie shows the area instead of the add row, and an un-win brings the add row back, Paused", async ({ ownerPage }) => {
  await seedCompleteWinnie(ownerPage, "Done and dusted");
  await visit(ownerPage, "/");
  const area = ownerPage.getByRole("region", { name: "Winnie Complete" });
  const addRow = ownerPage.getByRole("form", { name: "Add Challenge" });

  await expect(area.getByRole("heading", { level: 2, name: "Every Challenge Won!" })).toBeVisible();
  await expect(area).toContainText(/2 Challenges Won in \d\d:\d\d on the Total Timer\. Share it, or run it again\./);
  await expect(addRow).toHaveCount(0);

  const row = ownerPage.getByRole("listitem").filter({ hasText: "Speedrun" });
  await row.getByRole("switch", { name: "Won · undo, Speedrun" }).click();
  await expect(area).toHaveCount(0);
  await expect(addRow).toBeVisible();
  await expect(ownerPage.locator("[data-hero]").getByRole("timer", { name: "Total Timer" })).toHaveText(/, paused$/);
});

test("Share the win copies the Share Link and says so", async ({ ownerPage }) => {
  const winnie = await seedCompleteWinnie(ownerPage, "Shared win");
  await visit(ownerPage, "/");
  const origin = new URL(ownerPage.url()).origin;
  await ownerPage.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });

  await ownerPage.getByRole("button", { name: "Share the win" }).click();

  await expect(ownerPage.getByRole("status").filter({ hasText: "Shared View link copied." })).toBeVisible();
  expect(await ownerPage.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}${sharePath(winnie)}`);
});

test("Run it again opens the Duplicate dialog, selects a copy that is Not started, and its sticky toast copies the copy's Overlay link", async ({ ownerPage }) => {
  const name = "Again and again";
  await seedCompleteWinnie(ownerPage, name);
  await visit(ownerPage, "/");
  const origin = new URL(ownerPage.url()).origin;
  await ownerPage.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });

  await ownerPage.getByRole("button", { name: "Run it again" }).click();
  // The same Duplicate dialog as the Winnie's menu (#508), the name prefilled
  await expect(copyNameField(duplicateDialogOf(ownerPage))).toHaveValue(`${name} (copy)`);
  await confirmDuplicate(ownerPage);

  const toast = ownerPage.getByRole("status").filter({ hasText: "Fresh timers, same Challenges. OBS still shows the Complete Winnie, so copy the new Overlay link into it." });
  await expect(toast).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 1, name: `${name} (copy)`, exact: true })).toBeVisible();
  await expect(ownerPage.getByText("0 / 2 won · 0%")).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Start Winnie" })).toBeVisible();
  await expect(ownerPage.getByRole("region", { name: "Winnie Complete" })).toHaveCount(0);
  await expect(ownerPage.getByRole("form", { name: "Add Challenge" })).toBeVisible();

  // A success toast leaves after 4 s; this one stays until it is closed or used.
  await ownerPage.waitForTimeout(5000);
  await expect(toast).toBeVisible();

  const winnies = await ownerRequest<{ name: string; shareCode: string }[]>(ownerPage.request, "GET", "/api/winnies");
  const copy = winnies.find(w => w.name === `${name} (copy)`)!;
  await toast.getByRole("button", { name: "Copy Overlay link" }).click();
  await expect(ownerPage.getByRole("status").filter({ hasText: "Copied. Paste it into your OBS Browser Source." })).toBeVisible();
  expect(await ownerPage.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}${overlayPath(copy)}`);
});

test("a blocked clipboard on Share the win says it could not copy, and claims no selection", async ({ ownerPage }) => {
  await seedCompleteWinnie(ownerPage, "Blocked win");
  await ownerPage.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await visit(ownerPage, "/");

  await ownerPage.getByRole("button", { name: "Share the win" }).click();

  // The area has no address field to select, unlike the Share menu.
  await expect(ownerPage.getByRole("alert").filter({ hasText: "Couldn’t copy the link. Try again." })).toBeVisible();
  await expect(ownerPage.getByRole("alert").filter({ hasText: "selected" })).toHaveCount(0);
  await expect(ownerPage.getByRole("status").filter({ hasText: "Shared View link copied." })).toHaveCount(0);
});

test("a blocked clipboard on Copy Overlay link keeps the sticky toast's text and its button, and never says Copied", async ({ ownerPage }) => {
  await seedCompleteWinnie(ownerPage, "Blocked again");
  await ownerPage.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await visit(ownerPage, "/");

  await ownerPage.getByRole("button", { name: "Run it again" }).click();
  await confirmDuplicate(ownerPage);
  const toast = ownerPage.getByRole("status").filter({ hasText: "Fresh timers, same Challenges." });
  await expect(toast).toBeVisible();

  await toast.getByRole("button", { name: "Copy Overlay link" }).click();
  await expect(ownerPage.getByRole("alert").filter({ hasText: "Couldn’t copy the link. Try again." })).toBeVisible();
  await expect(ownerPage.getByText("Copied. Paste it into your OBS Browser Source.")).toHaveCount(0);
  // The Owner can try again from the same toast.
  await expect(toast.getByRole("button", { name: "Copy Overlay link" })).toBeVisible();
});
