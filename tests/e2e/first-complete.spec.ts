import type { Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The Workspace celebrates a Winnie's first Complete only (#182): the response to the Owner's own action says
// whether it set the Winnie's first completed at.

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
  const banner = ownerPage.getByText(/Win-challenge complete/);
  const row = ownerPage.getByRole("listitem").filter({ hasText: "Speedrun" });

  await row.getByRole("switch", { name: "Mark Won, Speedrun" }).click();
  await expect(banner).toBeVisible();
  await expect.poll(celebrations).toBe(1);
  // Let the burst end, so a second one would show as a canvas of its own.
  await expect(celebration(ownerPage)).toHaveCount(0, { timeout: 20_000 });

  await row.getByRole("switch", { name: "Won · undo, Speedrun" }).click();
  await expect(banner).toHaveCount(0);

  const wonAgain = statusSaved(ownerPage);
  await row.getByRole("switch", { name: "Mark Won, Speedrun" }).click();
  await wonAgain;
  await expect(banner).toBeVisible();
  // There is no event for "nothing happened": the first burst started well inside this wait.
  await ownerPage.waitForTimeout(1500);
  expect(await celebrations()).toBe(1);
});
