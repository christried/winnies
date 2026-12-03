import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The Workspace celebrates a Winnie's first Complete only (#182): the response to the Owner's own action says
// whether it set the Winnie's first completed at. A Complete Winnie shows the Complete area (#424), with "Share the win"
// and "Run it again", in the add row's place.

// Today's celebration is canvas-confetti, which adds a canvas to the body for a burst and removes it when the
// burst is over. A burst fired during another shares its canvas, so a test lets one end before it provokes the next.
function celebration(page: Page) {
  return page.locator("body > canvas");
}

// Counts the canvases ever added to the body: the bursts, however short one is.
async function countCelebrations(page: Page) {
  await page.evaluate(() => {
    const counter = window as unknown as { celebrations: number };
    counter.celebrations = 0;
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLCanvasElement)
            counter.celebrations += 1;
        }
      }
    }).observe(document.body, { childList: true });
  });
  return () => page.evaluate(() => (window as unknown as { celebrations: number }).celebrations);
}

// Resolves once the server has answered the win or un-win of a Challenge.
function statusSaved(page: Page) {
  return page.waitForResponse(response => response.request().method() === "PATCH"
    && /\/api\/challenges\/[^/]+$/.test(new URL(response.url()).pathname));
}

test("completing a Winnie for the first time celebrates, completing it again after an un-win does not", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Once only",
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(ownerPage, "/");
  const celebrations = await countCelebrations(ownerPage);
  const area = ownerPage.getByRole("region", { name: "Winnie Complete" });
  const row = ownerPage.getByRole("listitem").filter({ hasText: "Speedrun" });

  await row.getByRole("switch", { name: "Mark Won, Speedrun" }).click();
  await expect(area).toBeVisible();
  await expect.poll(celebrations).toBe(1);
  // Let the burst end, so a second one would show as a canvas of its own.
  await expect(celebration(ownerPage)).toHaveCount(0, { timeout: 20_000 });

  await row.getByRole("switch", { name: "Won · undo, Speedrun" }).click();
  await expect(area).toHaveCount(0);

  const wonAgain = statusSaved(ownerPage);
  await row.getByRole("switch", { name: "Mark Won, Speedrun" }).click();
  await wonAgain;
  await expect(area).toBeVisible();
  // There is no event for "nothing happened": the first burst started well inside this wait.
  await ownerPage.waitForTimeout(1500);
  expect(await celebrations()).toBe(1);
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
  await expect(ownerPage.locator("[data-hero]").getByText(/^Paused/)).toBeVisible();
});

test("Share the win copies the Share Link and says so", async ({ ownerPage }) => {
  const winnie = await seedCompleteWinnie(ownerPage, "Shared win");
  await visit(ownerPage, "/");
  const origin = new URL(ownerPage.url()).origin;
  await ownerPage.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });

  await ownerPage.getByRole("button", { name: "Share the win" }).click();

  await expect(ownerPage.getByRole("status").filter({ hasText: "Shared View link copied." })).toBeVisible();
  expect(await ownerPage.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}/shared/${winnie.shareSlug}`);
});

test("Run it again selects a copy that is Not started, and its sticky toast copies the copy's Overlay link", async ({ ownerPage }) => {
  const name = "Again and again";
  await seedCompleteWinnie(ownerPage, name);
  await visit(ownerPage, "/");
  const origin = new URL(ownerPage.url()).origin;
  await ownerPage.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });

  await ownerPage.getByRole("button", { name: "Run it again" }).click();

  const toast = ownerPage.getByRole("status").filter({ hasText: "Fresh timers, same Challenges. OBS still shows the finished Winnie, so copy the new Overlay link into it." });
  await expect(toast).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 1, name: `${name} (copy)`, exact: true })).toBeVisible();
  await expect(ownerPage.getByText("0 / 2 won · 0%")).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Start Winnie" })).toBeVisible();
  await expect(ownerPage.getByRole("region", { name: "Winnie Complete" })).toHaveCount(0);
  await expect(ownerPage.getByRole("form", { name: "Add Challenge" })).toBeVisible();

  // A success toast leaves after 4 s; this one stays until it is closed or used.
  await ownerPage.waitForTimeout(5000);
  await expect(toast).toBeVisible();

  const winnies = await ownerRequest<{ name: string; shareSlug: string }[]>(ownerPage.request, "GET", "/api/winnies");
  const copy = winnies.find(w => w.name === `${name} (copy)`)!;
  await toast.getByRole("button", { name: "Copy Overlay link" }).click();
  await expect(ownerPage.getByRole("status").filter({ hasText: "Copied. Paste it into your OBS Browser Source." })).toBeVisible();
  expect(await ownerPage.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}/shared/${copy.shareSlug}/overlay`);
});
