import type { Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { overlayPath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// Overlay settings in the built app (#688, spec #477 stories 1–3, 10, 11, 13 and 39): an Owner opens the page from the
// share menu and the Profile, sets the Challenges a page, and the Overlay in OBS (here a second, signed-out context)
// takes it at its next poll, without a reload; Reset to default brings today's pages back. The controls' look and keys
// are the stories', the rules of the pages and the cap the unit tests', the API's answers the API tests'.

test.use({
  viewport: { width: 1920, height: 1080 },
});

// The Overlay's poll asks every 5 s (POLL_INTERVAL_MS in app/utils/shared-poll.ts), plus 5 s for the request and the render.
const POLL_WAIT_MS = 5_000 + 5_000;

/**
 * The games of the Overlay's rows on show.
 * @param page the Overlay
 * @returns a locator of them
 */
function games(page: Page) {
  return page.getByRole("listitem").locator("[data-game]");
}

/**
 * The Overlay's page dots, one a page.
 * @param page the Overlay
 * @returns a locator of them
 */
function dots(page: Page) {
  return page.locator("[data-page-dots] [data-dot]");
}

/**
 * Waits for the page's next write of the Overlay settings to be answered.
 * @param page the Owner's page
 * @param path the write's path, the settings' own or their reset's
 * @param method its method
 * @returns the answer, once in
 */
function written(page: Page, path: string, method: string) {
  return page.waitForResponse(response => new URL(response.url()).pathname === path && response.request().method() === method);
}

test("an Owner sets 3 Challenges a page from the share menu, the Overlay follows, and Reset brings 5 back", async ({ page, ownerPage }) => {
  test.slow();
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Overlay settings test Winnie",
    challenges: Array.from({ length: 7 }, (_, i) => ({ game: `Game ${i + 1}` })),
  });

  // The Overlay in OBS: today's pages, 7 dealt as 4 and 3.
  await visit(page, overlayPath(winnie));
  await expect(games(page)).toHaveCount(4);

  // The Workspace's share menu leads to the page, under the Overlay's address.
  await visit(ownerPage, "/");
  await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
  await ownerPage.getByRole("dialog", { name: "Share this Winnie" }).getByRole("link", { name: "Overlay settings" }).click();
  await expect(ownerPage).toHaveURL(/\/overlay$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Overlay settings" })).toBeVisible();
  await expect(ownerPage).toHaveTitle(/^Overlay settings · /);

  // The preview shows the Winnie the Workspace had open, by today's pages.
  const preview = ownerPage.locator("[data-overlay-preview]");
  await expect(preview.locator("[data-preview-picker]")).toContainText("Overlay settings test Winnie");
  await expect(preview.locator("[data-preview-stage] [data-row]")).toHaveCount(4);

  // 3 a page: the slider writes where it is let go, and the preview shows it at once.
  const perPage = ownerPage.getByRole("slider", { name: "Challenges per page" });
  await expect(perPage).toHaveValue("5");
  const write = written(ownerPage, "/api/user/overlay-settings", "PATCH");
  await perPage.fill("3");
  expect((await write).ok()).toBe(true);
  await expect(preview.locator("[data-preview-stage] [data-row]")).toHaveCount(3);

  // The Overlay takes it at its next poll, without a reload: 7 dealt as 3, 2 and 2. It keeps turning meanwhile, so the
  // page on show is any of the three.
  await expect(dots(page)).toHaveCount(3, { timeout: POLL_WAIT_MS });
  expect(await games(page).count()).toBeLessThanOrEqual(3);

  // The page keeps it: a reload reads it back.
  await ownerPage.reload();
  await expect(ownerPage.getByRole("slider", { name: "Challenges per page" })).toHaveValue("3");

  // Reset to default asks first, then brings 5 a page back, on the page and on the Overlay.
  await ownerPage.getByRole("button", { name: "Reset to default" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Reset your Overlay?" });
  await expect(dialog).toBeVisible();
  const reset = written(ownerPage, "/api/user/overlay-settings/reset", "POST");
  await dialog.getByRole("button", { name: "Reset", exact: true }).click();
  expect((await reset).ok()).toBe(true);
  await expect(dialog).toBeHidden();
  await expect(ownerPage.getByRole("slider", { name: "Challenges per page" })).toHaveValue("5");
  await expect(dots(page)).toHaveCount(2, { timeout: POLL_WAIT_MS });
  expect(await games(page).count()).toBeGreaterThanOrEqual(3);
});

test("the Profile links to Overlay settings, and a signed-out visitor is sent to sign in", async ({ page, ownerPage }) => {
  await visit(ownerPage, "/profile");
  await ownerPage.getByRole("link", { name: "Overlay settings" }).click();
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Overlay settings" })).toBeVisible();
  // Without Winnies the preview shows the Example run's sample, and there is nothing to pick.
  await expect(ownerPage.locator("[data-preview-picker]")).toContainText("Kitty vs. the world");
  await expect(ownerPage.getByRole("button", { name: /^Preview:/ })).toHaveCount(0);

  // The Landing, where the sign-in is.
  await visit(page, "/overlay");
  await expect(page).toHaveURL(/\/$/);
});
