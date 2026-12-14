import type { Page } from "@playwright/test";
import { LANGUAGE_COOKIE } from "../../shared/constants";
import { signInAgain } from "../support/owner";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { chooseLanguageInBrowser } from "./support/preference";
import { openingTag, servedHtml } from "./support/served-html";
import { openSettingsPopover, pickLanguage, settingsPopover } from "./support/settings-popover";

// The language is a Preference (spec #483, ADR 0008): English or Deutsch, chosen in the cog. Signed in, the account
// decides; signed out, a cookie; and whoever never chose gets English, whatever their browser lists (ADR 0010). The server
// renders the page in that language, which is read here from the served HTML (`request.get`): what a browser gets
// before any script runs, so no page flashes in the other language. Playwright's browser asks for en-US.

/** The language the server declared on <html> for a path. */
async function servedLanguage(page: Page, path: string) {
  return openingTag(await servedHtml(page, path), "html").match(/\slang="([^"]*)"/)?.[1];
}

/**
 * A browser set to German: its pages' requests and `navigator.languages` come from `locale`, and the header says the
 * same for `request.get`, which does not read `locale`.
 */
const GERMAN_BROWSER = {
  locale: "de-DE",
  extraHTTPHeaders: { "accept-language": "de-DE,de;q=0.9,en;q=0.8" },
};

/** The language cookie the browser holds, as its raw value. */
async function languageCookie(page: Page) {
  return (await page.context().cookies()).find(cookie => cookie.name === LANGUAGE_COOKIE)?.value;
}

test("signed out, choosing Deutsch turns the Landing German in place, and it stays German after a reload", async ({ page }) => {
  await visit(page, "/");
  const html = page.locator("html");
  const banner = page.getByRole("banner");
  await expect(html).toHaveAttribute("lang", "en");
  await expect(banner.getByRole("link", { name: "How it works" })).toBeVisible();
  const address = page.url();

  // Every request from here on would be a reload or a save: there is neither.
  const requests: string[] = [];
  page.on("request", request => requests.push(request.url()));

  const popover = await openSettingsPopover(page);
  await expect(popover.getByRole("radio", { name: "English" })).toBeChecked();
  await pickLanguage(page, "Deutsch");

  // In place: the nav, the popover's own words, the shared pieces and the footer, with the popover still open.
  await expect(html).toHaveAttribute("lang", "de");
  await expect(popover).toBeVisible();
  await expect(popover).toHaveAccessibleName("Einstellungen");
  await expect(popover.getByRole("radio", { name: "Deutsch" })).toBeChecked();
  await expect(popover.getByRole("radio")).toHaveText([
    "Hell",
    "Dunkel",
    "System",
    "Kawaii",
    "Minimal",
    "English",
    "Deutsch",
  ]);
  await expect(popover.getByRole("switch", { name: "Weniger Bewegung" })).toBeVisible();
  await expect(banner.getByRole("navigation", { name: "Hauptnavigation" }).getByRole("listitem"))
    .toHaveText([
      "Start",
      "So funktioniert’s",
      "Beispiel-Run",
      "Loslegen",
    ]);
  await expect(banner.getByRole("button", { name: "Anmelden", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Winniebert anstupsen" })).toBeVisible();
  const footer = page.getByRole("navigation", { name: "Fußzeile" });
  await expect(footer.getByRole("link")).toHaveText([
    "Startseite",
    "Impressum",
    "Datenschutzerklärung",
    "Changelog",
    "Problem melden",
  ]);

  // No toast, no reload, no save, and the address is the same. The one request is for the German messages. A Kawaii
  // cursor's picture is a public file the browser fetches when an element first wears it (`cursors.css`): the Landing's
  // popover has the Look's ⓘ (#796), whose help cursor comes with it, and that is neither a reload nor a save.
  await expect(page.getByRole("region", { name: "Benachrichtigungen" }).locator("[data-toast-dismiss]")).toHaveCount(0);
  expect(page.url()).toBe(address);
  expect(requests.filter(url => !["/_nuxt/", "/_i18n/", "/cursors/"].some(path => new URL(url).pathname.startsWith(path))))
    .toEqual([]);

  // The browser keeps it: the next visit is German from the server, on every page.
  expect(await languageCookie(page)).toBe("de");
  expect(await servedLanguage(page, "/")).toBe("de");
  expect(await servedHtml(page, "/")).toContain("So funktioniert’s");
  await page.reload();
  await expect(html).toHaveAttribute("lang", "de");
  await expect(banner.getByRole("link", { name: "So funktioniert’s" })).toBeVisible();
  // A page change in the browser keeps it, and no address carries it.
  await page.getByRole("navigation", { name: "Fußzeile" }).getByRole("link", { name: "Changelog" }).click();
  await expect(page).toHaveURL(/\/changelog$/);
  // The address changes before the page does: until the Changelog's own hero shows, the Landing (and its cog) is still
  // on screen, and a popover opened there goes with it.
  await expect(page.getByRole("region", { name: "Changelog", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Fußzeile" }).getByRole("link", { name: "Impressum" })).toBeVisible();
  await expect(html).toHaveAttribute("lang", "de");

  // And back to English, in place again.
  await pickLanguage(page, "English");
  await expect(html).toHaveAttribute("lang", "en");
  await expect(page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Imprint" })).toBeVisible();
  await expect(settingsPopover(page)).toBeVisible();
  expect(await languageCookie(page)).toBe("en");
});

test.describe("a first visit", () => {
  for (const acceptLanguage of [
    "de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7",
    "de",
    "en-US,en;q=0.9,de;q=0.8",
    "fr-FR,fr;q=0.9,de;q=0.8",
  ]) {
    test(`with "${acceptLanguage}" is served in English`, async ({ page }) => {
      const response = await page.request.get("/", {
        headers: { "accept-language": acceptLanguage },
      });
      const served = await response.text();
      expect(openingTag(served, "html")).toContain(`lang="en"`);
      expect(served).toContain("How it works");
      // Nothing is kept for someone who did not choose.
      expect(response.headers()["set-cookie"] ?? "").not.toContain(LANGUAGE_COOKIE);
    });
  }

  test("in a German browser is English until Deutsch is chosen, and stays German after a reload", async ({ browser, clientAddress }) => {
    const context = await browser.newContext({
      ...GERMAN_BROWSER,
      extraHTTPHeaders: {
        ...GERMAN_BROWSER.extraHTTPHeaders,
        ...clientAddress,
      },
    });
    const page = await context.newPage();
    expect(await servedLanguage(page, "/")).toBe("en");

    await visit(page, "/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("lang", "en");
    await expect(page.getByRole("banner").getByRole("link", { name: "How it works" })).toBeVisible();
    const popover = await openSettingsPopover(page);
    await expect(popover.getByRole("radio", { name: "English" })).toBeChecked();
    // Not a choice: no cookie until they make one.
    expect(await languageCookie(page)).toBeUndefined();

    await pickLanguage(page, "Deutsch");
    await expect(html).toHaveAttribute("lang", "de");
    expect(await languageCookie(page)).toBe("de");
    await page.reload();
    await expect(html).toHaveAttribute("lang", "de");
    await expect(page.getByRole("banner").getByRole("link", { name: "So funktioniert’s" })).toBeVisible();
    await context.close();
  });

  test("a language cookie nobody can read counts as no choice", async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: LANGUAGE_COOKIE, value: "klingon", url: baseURL! },
    ]);
    expect(await servedLanguage(page, "/")).toBe("en");
  });
});

test("signed in, the choice is kept with the account: it survives signing out and in again on a fresh browser, and wins over that browser's cookie", async ({ browser, owner, ownerPage, clientAddress, baseURL }) => {
  await seedWinnie(ownerPage.request, { name: "Language test Winnie" });
  await visit(ownerPage, "/");
  const html = ownerPage.locator("html");
  await expect(html).toHaveAttribute("lang", "en");
  const address = ownerPage.url();

  await openSettingsPopover(ownerPage);
  const saved = ownerPage.waitForResponse(response => response.url().endsWith("/api/user/language") && response.ok());
  await pickLanguage(ownerPage, "Deutsch");
  await expect(html).toHaveAttribute("lang", "de");
  await saved;
  const nav = ownerPage.getByRole("navigation", { name: "Hauptnavigation" });
  await expect(nav.getByRole("button", { name: "Winnie erstellen" }).first()).toBeVisible();
  await expect(nav.getByRole("button", { name: "Konto, Test Owner" })).toBeVisible();
  await expect(settingsPopover(ownerPage)).toBeVisible();
  // What the Owner had selected is kept, and so is the address.
  await expect(ownerPage.getByRole("heading", { name: "Language test Winnie" })).toBeVisible();
  expect(ownerPage.url()).toBe(address);

  // The account's menu, in German.
  await ownerPage.keyboard.press("Escape");
  await nav.getByRole("button", { name: "Konto, Test Owner" }).click();
  const menu = ownerPage.getByRole("menu", { name: "Konto, Test Owner" });
  await expect(menu.getByText("Angemeldet als Test Owner")).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Abmelden" })).toBeVisible();

  // Signing out: the browser is left with the account's language.
  expect((await ownerPage.request.post("/api/auth/sign-out", {
    headers: { origin: baseURL! },
    data: {},
  })).ok()).toBe(true);
  expect(await languageCookie(ownerPage)).toBe("de");
  expect(await servedLanguage(ownerPage, "/")).toBe("de");

  // A fresh browser that asks for English and holds an English cookie: signed out it is English, signed in the
  // account's German, and the page load rewrites the cookie.
  const context = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await chooseLanguageInBrowser(context, baseURL!, "en");
  const fresh = await context.newPage();
  expect(await servedLanguage(fresh, "/")).toBe("en");

  await context.addCookies((await signInAgain(owner)).cookies);
  expect(await servedLanguage(fresh, "/")).toBe("de");
  await visit(fresh, "/");
  await expect(fresh.locator("html")).toHaveAttribute("lang", "de");
  await expect(fresh.getByRole("navigation", { name: "Hauptnavigation" })).toBeVisible();
  expect(await languageCookie(fresh)).toBe("de");
  await context.close();
});

test("an Owner who never chose gets English in a German browser, whatever cookie it holds", async ({ browser, owner, clientAddress, baseURL }) => {
  const context = await browser.newContext({
    ...GERMAN_BROWSER,
    extraHTTPHeaders: {
      ...GERMAN_BROWSER.extraHTTPHeaders,
      ...clientAddress,
    },
  });
  await context.addCookies(owner.cookies);
  await chooseLanguageInBrowser(context, baseURL!, "de");
  const page = await context.newPage();

  expect(await servedLanguage(page, "/")).toBe("en");
  await visit(page, "/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  // Nothing of the account's to mirror: the cookie stays as the browser sent it.
  expect(await languageCookie(page)).toBe("de");
  await context.close();
});

test("the shared pieces read German: the kit's Close and the toast stack", async ({ ownerPage }) => {
  expect((await ownerPage.request.put("/api/user/language", {
    data: { language: "de" },
  })).ok()).toBe(true);
  await seedWinnie(ownerPage.request, { name: "Shared pieces Winnie" });
  await visit(ownerPage, "/");

  await expect(ownerPage.getByRole("region", { name: "Benachrichtigungen" })).toBeAttached();
  await expect(ownerPage.getByRole("button", { name: "Winniebert anstupsen" })).toBeVisible();
  await ownerPage.getByRole("navigation", { name: "Hauptnavigation" }).getByRole("button", { name: "Winnie erstellen" }).first().click();
  await expect(ownerPage.getByRole("dialog").getByRole("button", { name: "Schließen" })).toBeVisible();
});
