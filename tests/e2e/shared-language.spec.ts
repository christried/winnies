import type { Page } from "@playwright/test";
import { LANGUAGE_COOKIE } from "../../shared/constants";
import { goneSharePath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { openSettingsPopover, pickLanguage } from "./support/settings-popover";
import { seedSpeedrunWinnie } from "./support/winnies";

// The Shared View speaks its Viewer's language, whatever its Owner speaks (spec #483, #544): the Viewer's Preference
// decides, as on any page. The Owner chooses through the API with the Owner's session (`ownerPage.request`); the default
// `page` is a signed-out Viewer, who chooses with the language cookie or the cog. What the Owner typed stays as typed.

/**
 * The Owner's language, saved with the account as the cog saves it.
 * @param ownerPage the Owner's page
 * @param language the language to keep
 */
async function ownerSpeaks(ownerPage: Page, language: "en" | "de") {
  const response = await ownerPage.request.put("/api/user/language", {
    data: { language },
  });
  expect(response.ok()).toBe(true);
}

/**
 * A signed-out Viewer who chose a language in an earlier visit: the cookie the cog leaves.
 * @param page the Viewer's page
 * @param baseURL the app's address
 * @param language the Viewer's language
 */
async function viewerSpeaks(page: Page, baseURL: string, language: "en" | "de") {
  await page.context().addCookies([
    { name: LANGUAGE_COOKIE, value: language, url: baseURL },
  ]);
}

test("a German Viewer reads an English Owner's Shared View in German, and the cog turns it English in place", async ({ page, ownerPage, baseURL }) => {
  await ownerSpeaks(ownerPage, "en");
  const winnie = await seedSpeedrunWinnie(ownerPage, "Kitty vs. the world");
  await viewerSpeaks(page, baseURL!, "de");

  await visit(page, sharePath(winnie));
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.getByText("Zuschauer", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Link kopieren" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Selbst spielen!" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Winnie-Übersicht" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Challenges", exact: true })).toBeVisible();
  await expect(page.getByText("1 Challenge", { exact: true })).toHaveCount(0);
  const hero = page.getByRole("region", { name: "Winnie-Übersicht" });
  await expect(hero.getByRole("timer", { name: "Gesamt-Timer", exact: true })).toBeVisible();
  await expect(hero.getByText("Gesamt-Timer", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("timer", { name: "Challenge-Timer, Speedrun" })).toBeVisible();
  await expect(page.locator("[data-fresh-text]")).toHaveText(/^(Gerade aktualisiert|Vor \d+ s aktualisiert)$/);

  await openSettingsPopover(page);
  await pickLanguage(page, "English");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText("View only")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
  await expect(page.getByRole("timer", { name: "Challenge Timer, Speedrun" })).toBeVisible();
  await expect(page.getByText("Kitty vs. the world", { exact: true })).toBeVisible();
});

test("an English Viewer reads a German Owner's Shared View in English", async ({ page, ownerPage }) => {
  await ownerSpeaks(ownerPage, "de");
  const winnie = await seedSpeedrunWinnie(ownerPage, "Mein Run");

  await visit(page, sharePath(winnie));
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText("View only")).toBeVisible();
  await expect(page.getByText("1 Challenge", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Zuschauer", { exact: true })).toHaveCount(0);
});

test("a German Viewer's Copy dialog asks them to sign in, in German", async ({ page, ownerPage, baseURL }) => {
  await ownerSpeaks(ownerPage, "en");
  const winnie = await seedSpeedrunWinnie(ownerPage, "Kitty vs. the world");
  await viewerSpeaks(page, baseURL!, "de");

  await visit(page, sharePath(winnie));
  await page.getByRole("button", { name: "Selbst spielen!" }).click();
  const dialog = page.getByRole("dialog", { name: "Selbst spielen!" });
  await expect(dialog).toContainText("„Kitty vs. the world“ kopieren");
  await expect(dialog.getByRole("button", { name: "Mit Discord anmelden" })).toBeVisible();
  await expect(dialog.getByText("Kopien wohnen in deinem eigenen Konto, du musst dich also zuerst anmelden.")).toBeVisible();
});

test("Gone speaks its Viewer's German", async ({ page, baseURL }) => {
  await viewerSpeaks(page, baseURL!, "de");

  await visit(page, goneSharePath());
  const gone = page.getByRole("region", { name: "Diese Winnie gibt’s nicht (mehr)." });
  await expect(gone).toBeVisible();
  await expect(gone.getByRole("link", { name: "Mach deine eigene Winnie" })).toHaveAttribute("href", "/");
});
