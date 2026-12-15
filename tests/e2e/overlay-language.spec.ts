import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { saveToAccount } from "./support/preference";
import { openingTag, servedHtml } from "./support/served-html";

// The Overlay speaks its Owner's language (#545, spec #483): OBS has no Preference, so the snapshot carries the Owner's
// and the page renders in it, from the server on, and follows a change at its next poll without anyone touching OBS.
// The reader here is a signed-out browser that asks for en-US, like most OBS installs; a Viewer's Shared View keeps the
// Viewer's language. Gone has no Owner and speaks English. Which words fit is the component test's (`overlay-german.test.ts`).

/** The poll's 5 s, and room for the request, the German messages and the render. */
const POLL_WAIT_MS = 5_000 + 5_000;

test.use({
  viewport: { width: 1920, height: 1080 },
});

/** The language the server declared on <html> for a path, before any script runs. */
async function servedLanguage(page: Page, path: string) {
  return openingTag(await servedHtml(page, path), "html").match(/\slang="([^"]*)"/)?.[1];
}

async function seedTwoGames(ownerPage: Page) {
  return seedWinnie(ownerPage.request, {
    name: "Sprachtest",
    challenges: [
      { game: "Game 1" },
      { game: "Game 2" },
    ],
  });
}

test("the Overlay follows its Owner's language after a change, while a Viewer's Shared View keeps the Viewer's", async ({ page, ownerPage, browser }) => {
  test.setTimeout(60_000);
  const winnie = await seedTwoGames(ownerPage);
  await saveToAccount(ownerPage, { language: "de" });
  const overlay = overlayPath(winnie);

  // German from the server's first byte: no English flashes first.
  expect(await servedLanguage(page, overlay)).toBe("de");
  await visit(page, overlay);
  const html = page.locator("html");
  await expect(html).toHaveAttribute("lang", "de");
  await expect(page.getByText("0 / 2 gewonnen")).toBeVisible();
  await expect(page.getByRole("timer", { name: "Gesamt-Timer" })).toBeVisible();

  // A Viewer reading the same Winnie in English: the Shared View is theirs.
  const viewer = await browser.newPage();
  await visit(viewer, sharePath(winnie));
  await expect(viewer.locator("html")).toHaveAttribute("lang", "en");

  // The Owner changes their language: the Overlay follows at its next poll, and a Won shows in it.
  await saveToAccount(ownerPage, { language: "en" });
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "won" });
  await expect(page.getByText("1 / 2 won")).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(html).toHaveAttribute("lang", "en");
  await expect(page.getByRole("timer", { name: "Total Timer" })).toBeVisible();

  // And back, without a reload.
  await saveToAccount(ownerPage, { language: "de" });
  await expect(page.getByText("1 / 2 gewonnen")).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(html).toHaveAttribute("lang", "de");

  // The Viewer's Shared View never moved.
  await expect(viewer.locator("html")).toHaveAttribute("lang", "en");
  await viewer.close();
});

test("an Owner who never chose gets an English Overlay, whatever the reader's browser asks for", async ({ browser, ownerPage, clientAddress }) => {
  const winnie = await seedTwoGames(ownerPage);
  const context = await browser.newContext({
    locale: "de-DE",
    extraHTTPHeaders: { ...clientAddress, "accept-language": "de-DE,de;q=0.9" },
    viewport: { width: 1920, height: 1080 },
  });
  const page = await context.newPage();

  await visit(page, overlayPath(winnie));

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText("0 / 2 won")).toBeVisible();
  await context.close();
});

test("a Gone Overlay reads English, even for an Owner who speaks German", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedTwoGames(ownerPage);
  await saveToAccount(ownerPage, { language: "de" });
  await visit(page, overlayPath(winnie));
  await expect(page.getByText("0 / 2 gewonnen")).toBeVisible();

  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${winnie.id}`);

  await expect(page.getByRole("heading", { name: "This Winnie doesn’t exist (anymore)." })).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
