import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { overlayDots, overlayGames } from "./support/overlay";
import { holdProvider, SIGN_IN_START } from "./support/providers";
import { signInWithDiscordFromNav } from "./support/sign-in";

// Overlay settings in the built app (#688, spec #477 stories 1–3, 10, 11, 13, 18 and 39): an Owner opens the page from
// the share menu and the Profile, sets the Challenges a page and turns the Challenge Timers off, and the Overlay in OBS
// (here a second, signed-out context) takes each at its next poll, without a reload; Reset to default brings the
// defaults back. The controls' look and keys are the component tests', the rules of the pages and the cap the unit tests', the
// API's answers the API tests'.

test.use({
  viewport: { width: 1920, height: 1080 },
});

// The Overlay's poll asks every 5 s (POLL_INTERVAL_MS in app/utils/shared-poll.ts), plus 5 s for the request and the render.
const POLL_WAIT_MS = 5_000 + 5_000;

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

test("an Owner sets 3 Challenges a page and the Challenge Timers off, the Overlay follows, and Reset brings both back", async ({ page, ownerPage }) => {
  test.slow();
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Overlay settings test Winnie",
    challenges: Array.from({ length: 7 }, (_, i) => ({ game: `Game ${i + 1}` })),
  });

  // The Overlay in OBS: today's pages, 7 dealt as 4 and 3.
  await visit(page, overlayPath(winnie));
  await expect(overlayGames(page)).toHaveCount(4);

  // The Workspace's share menu leads to the page, under the Overlay's address.
  await visit(ownerPage, "/");
  await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
  await ownerPage.getByRole("dialog", { name: "Share this Winnie" }).getByRole("link", { name: "Overlay settings" }).click();
  await expect(ownerPage).toHaveURL(/\/overlay$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Overlay settings" })).toBeVisible();
  await expect(ownerPage).toHaveTitle(/^Winnies - Overlay settings$/);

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
  await expect(overlayDots(page)).toHaveCount(3, { timeout: POLL_WAIT_MS });
  expect(await overlayGames(page).count()).toBeLessThanOrEqual(3);

  // The Challenge Timers off (story 18): the switch writes at once, and the Overlay drops them at its next poll.
  await expect(overlayGames(page).first()).toBeVisible();
  await expect(page.locator("[data-row] [data-row-time]").first()).toBeVisible();
  const timers = ownerPage.getByRole("switch", { name: "Challenge Timers" });
  await expect(timers).toBeChecked();
  const timersOff = written(ownerPage, "/api/user/overlay-settings", "PATCH");
  await timers.click();
  expect((await timersOff).ok()).toBe(true);
  await expect(timers).not.toBeChecked();
  await expect(preview.locator("[data-preview-stage] [data-row-time]")).toHaveCount(0);
  await expect(page.locator("[data-row] [data-row-time]")).toHaveCount(0, { timeout: POLL_WAIT_MS });
  await expect(overlayGames(page).first()).toBeVisible();

  // The page keeps it: a reload reads it back.
  await ownerPage.reload();
  await expect(ownerPage.getByRole("slider", { name: "Challenges per page" })).toHaveValue("3");
  await expect(ownerPage.getByRole("switch", { name: "Challenge Timers" })).not.toBeChecked();

  // Reset to default asks first, then brings 5 a page back, on the page and on the Overlay.
  await ownerPage.getByRole("button", { name: "Reset to default" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Reset your Overlay?" });
  await expect(dialog).toBeVisible();
  const reset = written(ownerPage, "/api/user/overlay-settings/reset", "POST");
  await dialog.getByRole("button", { name: "Reset", exact: true }).click();
  expect((await reset).ok()).toBe(true);
  await expect(dialog).toBeHidden();
  await expect(ownerPage.getByRole("slider", { name: "Challenges per page" })).toHaveValue("5");
  await expect(ownerPage.getByRole("switch", { name: "Challenge Timers" })).toBeChecked();
  await expect(overlayDots(page)).toHaveCount(2, { timeout: POLL_WAIT_MS });
  await expect(page.locator("[data-row] [data-row-time]").first()).toBeVisible();
  expect(await overlayGames(page).count()).toBeGreaterThanOrEqual(3);
});

// The Overlay's own Look (spec #653 stories 39–52, #720): Minimal on the settings page, and the Overlay in OBS drops its
// Faces at its next poll and carries Minimal, whatever its viewer's own Look.
test("an Owner sets the Overlay's Look to Minimal, and the Overlay shows no Faces at its next poll", async ({ page, ownerPage }) => {
  test.slow();
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Overlay Look test Winnie",
    challenges: [
      { game: "Game 1" },
      { game: "Game 2" },
    ],
  });

  // Faces are off by default (spec #807, #826): the Owner turns them on first.
  await ownerRequest(ownerPage.request, "PATCH", "/api/user/overlay-settings", { showFaces: true });

  await visit(page, overlayPath(winnie));
  await expect(page.locator("[data-overlay-card] [data-face]").first()).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-look");
  await expect(page.locator("[data-particle-layer]")).toHaveCount(1);

  await visit(ownerPage, "/overlay");
  const look = ownerPage.getByRole("region", { name: "Look" }).getByRole("radiogroup", { name: "Look" });
  await expect(look.getByRole("radio", { name: "Kawaii" })).toBeChecked();
  const faces = ownerPage.getByRole("switch", { name: "Faces" });
  await expect(faces).toBeVisible();
  const write = written(ownerPage, "/api/user/overlay-settings", "PATCH");
  await look.getByRole("radio", { name: "Minimal" }).click();
  expect((await write).ok()).toBe(true);
  // The Faces' switch is hidden, and the preview shows the Overlay in Minimal at once.
  await expect(faces).toBeHidden();
  await expect(ownerPage.locator("[data-preview-stage] [data-face]")).toHaveCount(0);

  await expect(page.locator("[data-overlay-card] [data-face]")).toHaveCount(0, { timeout: POLL_WAIT_MS });
  await expect(page.locator("html")).toHaveAttribute("data-look", "minimal");
  await expect(overlayGames(page)).toHaveCount(2);
  // Minimal draws no particles: the layout's layer is not rendered, at the poll and on a fresh load.
  await expect(page.locator("[data-particle-layer]")).toHaveCount(0);
  await page.reload();
  await expect(overlayGames(page)).toHaveCount(2);
  await expect(page.locator("html")).toHaveAttribute("data-look", "minimal");
  await expect(page.locator("[data-particle-layer]")).toHaveCount(0);
});

test("the Profile links to Overlay settings, and a signed-out visitor is sent to sign in and back", async ({ page, ownerPage }) => {
  await visit(ownerPage, "/profile");
  await ownerPage.getByRole("link", { name: "Overlay settings" }).click();
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Overlay settings" })).toBeVisible();
  // Without Winnies the preview shows the Example run's sample, and there is nothing to pick.
  await expect(ownerPage.locator("[data-preview-picker]")).toContainText("Kitty vs. the world");
  await expect(ownerPage.getByRole("button", { name: /^Preview:/ })).toHaveCount(0);

  // Signed out: the Landing, where the sign-in is, whose sign-in comes back to the page (story 13).
  await holdProvider(page, "discord");
  await visit(page, "/overlay");
  await expect(page).toHaveURL(url => url.pathname === "/" && url.searchParams.get("returnTo") === "/overlay");
  const started = page.waitForRequest(SIGN_IN_START);
  await signInWithDiscordFromNav(page);
  expect((await started).postDataJSON()).toEqual({
    provider: "discord",
    callbackURL: "/overlay",
  });
});
