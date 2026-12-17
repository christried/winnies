import type { Page } from "@playwright/test";
import { setRole, signInAsOwner } from "../support/owner";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The admin panel as wide as the window (spec #849 stories 21 to 24, #857): at 1280 × 800, a laptop's window, no table of
// the panel scrolls sideways, in English and in German, whose words are longer. Every page with a table is visited with
// a row in it: the Winnies, the Owners, a Winnie's page, the Games, a Game's page, the Time checks and the Genres.

/**
 * Stores a language as the account's, as the cog does.
 * @param page the Admin's page
 * @param language the language
 */
async function chooseLanguage(page: Page, language: "en" | "de") {
  expect((await page.request.put("/api/user/language", {
    data: { language },
  })).ok()).toBe(true);
}

/**
 * Expects every table of the page in its place and none of them, nor the page, to scroll sideways.
 * @param page the Admin's page
 * @param path the page's address
 */
async function expectNoSidewaysScroll(page: Page, path: string) {
  await visit(page, path);
  const scrollers = page.locator("[data-admin-scroll]");
  await expect(scrollers.first(), path).toBeVisible();
  await expect(page.locator("tbody tr").first(), path).toBeVisible();
  await expectPageInWidth(page);
  const widths = await scrollers.evaluateAll(all => all.map(one => ({
    scroll: one.scrollWidth,
    client: one.clientWidth,
  })));
  for (const [index, width] of widths.entries())
    expect(width.scroll, `${path}, table ${index + 1} scrolls sideways`).toBeLessThanOrEqual(width.client);
}

/**
 * Expects the page itself not to scroll sideways, once its fonts are in.
 * @param page the Admin's page
 */
async function expectPageInWidth(page: Page) {
  const { scroll, client } = await page.evaluate(async () => {
    await window.document.fonts.ready;
    const root = window.document.documentElement;
    return { scroll: root.scrollWidth, client: root.clientWidth };
  });
  expect(scroll, "the page scrolls sideways").toBeLessThanOrEqual(client);
}

for (const language of ["en", "de"] as const) {
  test(`at 1280 × 800 no admin table scrolls sideways, in ${language === "en"
    ? "English"
    : "German"}`, async ({ browser, clientAddress, owner, ownerPage }) => {
    await setRole(owner, "admin");
    await chooseLanguage(ownerPage, language);
    await ownerPage.setViewportSize({ width: 1280, height: 800 });
    const word = owner.user.id.slice(0, 8);
    const game = `The Legend of Zelda: Tears of the Kingdom ${word}`;
    const other = await signInAsOwner("widekitty");
    const otherContext = await browser.newContext({ extraHTTPHeaders: clientAddress });
    await otherContext.addCookies(other.cookies);
    // A long Game and Variant, Won with a time of at least a second: its Time check waits.
    const winnie = await seedWinnie(otherContext.request, {
      name: `Wide tables ${word}`,
      challenges: [
        { game, spec: "All 152 shrines, no fast travel, Master Sword only", target: 3 },
      ],
    });
    await ownerRequest(otherContext.request, "POST", `/api/challenges/${winnie.challengeIds[0]}/timer`, { action: "start" });
    await ownerPage.waitForTimeout(1500);
    await ownerRequest(otherContext.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]}/counter`, { op: "set", count: 3 });
    await otherContext.close();

    await expectNoSidewaysScroll(ownerPage, "/admin");
    await expectNoSidewaysScroll(ownerPage, "/admin/owners");
    await expectNoSidewaysScroll(ownerPage, `/admin/winnies/${winnie.id}`);
    await expectNoSidewaysScroll(ownerPage, `/admin/catalog?search=${word}`);
    const link = ownerPage.getByRole("row").filter({ hasText: word }).getByRole("link", { name: game });
    const gamePath = new URL(await link.getAttribute("href") ?? "", ownerPage.url()).pathname;
    await expectNoSidewaysScroll(ownerPage, gamePath);
    await expectNoSidewaysScroll(ownerPage, "/admin/catalog/time-checks");
    await expectNoSidewaysScroll(ownerPage, "/admin/catalog/genres");
  });
}
