import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { expectAnswered } from "./support/rows";

// The offline banner (#401): offline is the browser's report or a request that got no answer; online again is the
// browser's report or a request that got one. A change made offline is rolled back with the offline toast, nothing is
// queued, and back online the Workspace shows the server's state.

const NAME = "Kitty vs. the world";
const BANNER = "Offline. Changes won’t save until you’re back.";
const TOAST = "You appear to be offline, that change was not saved.";

/**
 * The banner, found by its sentence.
 * @param page the Owner's page
 * @returns the banner's locator
 */
function banner(page: Page) {
  return page.locator("[data-offline-banner]");
}

/**
 * Seeds one Winnie with one Challenge and opens the Workspace.
 * @param page the Owner's page
 * @returns the seeded Winnie
 */
async function openWorkspace(page: Page) {
  const seeded = await seedWinnie(page.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });
  await visit(page, "/");
  return seeded;
}

/**
 * The row of the seeded Challenge.
 * @param page the Owner's page
 * @returns the row's locator
 */
function speedrunRow(page: Page) {
  return page.getByRole("listitem").filter({ hasText: "Speedrun" });
}

test("going offline shows the banner, and a change made then is rolled back with the toast", async ({ ownerPage }) => {
  await openWorkspace(ownerPage);
  await expect(banner(ownerPage)).toHaveCount(0);

  await ownerPage.context().setOffline(true);
  await expect(banner(ownerPage)).toHaveText(BANNER);
  // Nothing was saved in this tab yet, so the line is left out.
  await expect(banner(ownerPage)).not.toContainText("Last saved");

  // Controls stay enabled; the start is shown at once, then taken back.
  const row = speedrunRow(ownerPage);
  await row.getByRole("button", { name: "Start, Speedrun" }).click();
  await expect(ownerPage.getByText(TOAST)).toBeVisible();
  await expectAnswered(row.getByRole("button", { name: "Start, Speedrun" }));
  await expect(ownerPage.getByRole("button", { name: "Start Winnie" })).toBeVisible();

  await ownerPage.context().setOffline(false);
  await expect(banner(ownerPage)).toHaveCount(0);

  // Nothing was queued: the server never started it.
  await visit(ownerPage, "/");
  await expect(speedrunRow(ownerPage).getByRole("button", { name: "Start, Speedrun" })).toBeVisible();
});

test("“Last saved” counts up from the last write of this tab", async ({ ownerPage }) => {
  await openWorkspace(ownerPage);
  const row = speedrunRow(ownerPage);
  await row.getByRole("button", { name: "Start, Speedrun" }).click();
  await expectAnswered(row.getByRole("button", { name: "Pause, Speedrun" }));

  await ownerPage.context().setOffline(true);
  const lastSaved = /Last saved (\d+:\d{2}) ago/;
  const shown = async () => (await banner(ownerPage).textContent())?.match(lastSaved)?.[1];
  await expect(banner(ownerPage)).toContainText(lastSaved);
  const first = await shown();
  // The surface clock moves it on every second.
  await expect.poll(shown, { timeout: 5000 }).not.toBe(first);
  expect(first).toMatch(/^0:0\d$/);
  // Timers keep counting while offline.
  await expect(ownerPage.getByRole("button", { name: "Pause Winnie" })).toBeVisible();
});

test("back online, the banner leaves and the Workspace shows the server’s state", async ({ ownerPage }) => {
  const seeded = await openWorkspace(ownerPage);

  await ownerPage.context().setOffline(true);
  await expect(banner(ownerPage)).toBeVisible();

  // Another tab renames the Winnie meanwhile (the test's request context is not the page's network).
  await ownerRequest(ownerPage.request, "PATCH", `/api/winnies/${seeded.id}`, { name: "Cozy Sunday" });
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Cozy Sunday", exact: true })).toHaveCount(0);

  await ownerPage.context().setOffline(false);
  await expect(banner(ownerPage)).toHaveCount(0);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Cozy Sunday", exact: true })).toBeVisible();
});

test("a request that gets no answer shows the banner, and one that gets an answer takes it away", async ({ ownerPage }) => {
  await openWorkspace(ownerPage);
  const row = speedrunRow(ownerPage);

  // The browser still reports online; only this one request fails for lack of network.
  let starts = 0;
  await ownerPage.route("**/api/challenges/*/timer", async (route) => {
    starts++;
    if (starts === 1)
      await route.abort("internetdisconnected");
    else
      await route.continue();
  });

  await row.getByRole("button", { name: "Start, Speedrun" }).click();
  await expect(banner(ownerPage)).toBeVisible();
  await expect(ownerPage.getByText(TOAST)).toBeVisible();
  await expectAnswered(row.getByRole("button", { name: "Start, Speedrun" }));

  await row.getByRole("button", { name: "Start, Speedrun" }).click();
  await expectAnswered(row.getByRole("button", { name: "Pause, Speedrun" }));
  await expect(banner(ownerPage)).toHaveCount(0);
});

test("a reload that fails back online keeps the Workspace that is showing", async ({ ownerPage }) => {
  await openWorkspace(ownerPage);

  await ownerPage.context().setOffline(true);
  await expect(banner(ownerPage)).toBeVisible();

  await ownerPage.route("**/api/winnies", route => route.fulfill({ status: 500, body: "{}" }));
  const reload = ownerPage.waitForResponse("**/api/winnies");
  await ownerPage.context().setOffline(false);
  await reload;

  await expect(banner(ownerPage)).toHaveCount(0);
  await expect(speedrunRow(ownerPage)).toBeVisible();
  await expect(ownerPage.getByRole("heading", { name: "Something broke on our side." })).toHaveCount(0);
});
