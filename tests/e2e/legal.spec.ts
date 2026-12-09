import type { BrowserContext, Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";
import { chooseLanguageInBrowser } from "./support/preference";
import { pickLanguage } from "./support/settings-popover";

// The Imprint and the Privacy Policy (#534, spec #518): on Winnies itself at `/imprint` and `/privacy`, in the
// Changelog's look with its nav and footer, signed in or out. The footer's links open them in the same tab. The texts
// are the files this repository ships, `content/legal/<language>/*.md`: each page has a German and an English text and
// shows the reader's (#548, spec #483). The English one opens with the line that the German text is binding. The text's
// `lang` and the tab title follow the language; that both pages are kept out of search, under English titles, is the
// text tags' spec. Playwright's browser asks for en-US.

const PAGES = [
  {
    link: "Imprint",
    path: "/imprint",
    en: { heading: "Imprint", title: "Imprint" },
    de: { heading: "Impressum", title: "Impressum" },
  },
  {
    link: "Privacy Policy",
    path: "/privacy",
    en: { heading: "Privacy Policy", title: "Privacy Policy" },
    de: { heading: "Datenschutzerklärung", title: "Datenschutzerklärung" },
  },
] as const;

/** The operator's contact address on their own domain (#625, spec #640). */
const CONTACT_ADDRESS = "winnies@christried.me";

const BINDING = "This English text is a translation. Only the German text is binding.";

/**
 * A reader who chose German in an earlier visit (ADR 0010: the browser's own languages do not give German).
 * @param fixtures the test's fixtures
 * @param fixtures.context the reader's browser context
 * @param fixtures.baseURL the app's address
 */
function germanReader({ context, baseURL }: { context: BrowserContext; baseURL?: string }) {
  return chooseLanguageInBrowser(context, baseURL!, "de");
}

/** The page's text: the one article in the main landmark. */
const textOf = (page: Page) => page.getByRole("main").getByRole("article");

/**
 * Checks the page a footer link opened in an English browser: its address, its English text in the Changelog's frame,
 * and the tab title.
 * @param page the browser page
 * @param legal the page that should be open
 */
async function expectLegalPage(page: Page, legal: (typeof PAGES)[number]) {
  await expect(page).toHaveURL(legal.path);
  const text = textOf(page);
  await expect(text.getByRole("heading", { level: 1, name: legal.en.heading })).toBeVisible();
  await expect(text).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle(new RegExp(`^${legal.en.title} · `));
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
}

for (const legal of PAGES) {
  test(`signed out, the footer's ${legal.link} opens ${legal.path} in the same tab`, async ({ page }) => {
    await visit(page, "/");

    const link = page.getByRole("contentinfo").getByRole("link", { name: legal.link, exact: true });
    await expect(link).toHaveAttribute("href", legal.path);
    await expect(link).not.toHaveAttribute("target");
    await link.click();

    await expectLegalPage(page, legal);
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  });

  test(`signed in, the footer's ${legal.link} opens ${legal.path} in the same tab`, async ({ ownerPage: page }) => {
    await visit(page, "/changelog");

    await page.getByRole("contentinfo").getByRole("link", { name: legal.link, exact: true }).click();

    await expectLegalPage(page, legal);
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Sign in/ })).toHaveCount(0);
  });

  test(`${legal.path} in English opens with the line that the German text is binding`, async ({ page }) => {
    await visit(page, legal.path);

    const text = textOf(page);
    await expect(text.getByRole("paragraph").first()).toHaveText(BINDING);
  });

  test.describe(`${legal.path} in a German browser`, () => {
    test.beforeEach(germanReader);

    test("shows the German text, marked German, under a German tab title, without the English line", async ({ page }) => {
      await visit(page, legal.path);

      const text = textOf(page);
      await expect(text.getByRole("heading", { level: 1, name: legal.de.heading })).toBeVisible();
      await expect(text).toHaveAttribute("lang", "de");
      await expect(page).toHaveTitle(new RegExp(`^${legal.de.title} · `));
      await expect(text.getByText(BINDING)).toHaveCount(0);
    });
  });

  test(`${legal.path} turns German in place when Deutsch is chosen`, async ({ page }) => {
    await visit(page, legal.path);
    await expect(textOf(page).getByRole("heading", { level: 1, name: legal.en.heading })).toBeVisible();

    await pickLanguage(page, "Deutsch");

    const text = textOf(page);
    await expect(text.getByRole("heading", { level: 1, name: legal.de.heading })).toBeVisible();
    await expect(text).toHaveAttribute("lang", "de");
    await expect(page).toHaveTitle(new RegExp(`^${legal.de.title} · `));
    await expect(page).toHaveURL(legal.path);
  });
}

test("the Imprint, opened by its address, shows its text from the server", async ({ page }) => {
  await visit(page, "/imprint");

  const text = textOf(page);
  await expect(text.getByRole("heading", { level: 2, name: "Information pursuant to § 5 DDG" })).toBeVisible();
  await expect(text.getByRole("heading", { level: 2, name: "Consumer dispute resolution" })).toBeVisible();
});

test("the Privacy Policy, opened by its address, shows its sections up to its date and names the language cookie", async ({ page }) => {
  await visit(page, "/privacy");

  const text = textOf(page);
  await expect(text.getByRole("heading", { level: 2, name: "1. Controller" })).toBeVisible();
  await expect(text.getByRole("heading", { level: 2, name: "15. Date" })).toBeVisible();
  // A cookie's name is shown as it is set: its two leading underscores are not read as markdown's bold (#535).
  await expect(text.getByText("“__Secure-better-auth.session_token”")).toBeVisible();
  await expect(text.getByText("“winnies-language”")).toBeVisible();
  await expect(text.getByText("your colour scheme, “Reduce motion” and your chosen language are also stored in your account")).toBeVisible();
  // Twitch is a sign-in provider beside Discord, with what it passes on (#574).
  await expect(text.getByRole("heading", { level: 2, name: "5. Sign-in with Discord or Twitch" })).toBeVisible();
  await expect(text.getByText("Twitch (Twitch Interactive, Inc., USA)")).toBeVisible();
  await expect(text.getByText("your display name, your email address, the URL of your profile picture, your user ID at that provider")).toBeVisible();
  await expect(text.getByText("Date of this Privacy Policy: December 2026.")).toBeVisible();
  // The account remembers the newest Release its Owner has seen, so What's new shows each Release once (#625, spec #640).
  await expect(text.getByText("Your account also remembers the version number of the newest Release you have seen")).toBeVisible();
});

test("the Imprint and the Privacy Policy name winnies@christried.me as the contact address and no other", async ({ page }) => {
  for (const path of ["/imprint", "/privacy"]) {
    await visit(page, path);

    const text = textOf(page);
    await expect(text.getByText(CONTACT_ADDRESS).first()).toBeVisible();
    await expect(text.getByText(/@gmail\./)).toHaveCount(0);
  }
});

test.describe("in a German browser", () => {
  test.beforeEach(germanReader);

  test("the Imprint shows its German sections", async ({ page }) => {
    await visit(page, "/imprint");

    const text = textOf(page);
    await expect(text.getByRole("heading", { level: 2, name: "Angaben gemäß § 5 DDG" })).toBeVisible();
    await expect(text.getByRole("heading", { level: 2, name: "Verbraucherstreitbeilegung" })).toBeVisible();
  });

  test("the Privacy Policy shows its German sections up to its date and names the language cookie", async ({ page }) => {
    await visit(page, "/privacy");

    const text = textOf(page);
    await expect(text.getByRole("heading", { level: 2, name: "1. Verantwortlicher" })).toBeVisible();
    await expect(text.getByRole("heading", { level: 2, name: "15. Stand" })).toBeVisible();
    await expect(text.getByText("„__Secure-better-auth.session_token“")).toBeVisible();
    await expect(text.getByText("„winnies-language“")).toBeVisible();
    await expect(text.getByText("Farbschema, „Weniger Bewegung“ und die gewählte Sprache zusätzlich in Ihrem Konto gespeichert")).toBeVisible();
    await expect(text.getByRole("heading", { level: 2, name: "5. Anmeldung über Discord oder Twitch" })).toBeVisible();
    await expect(text.getByText("Twitch (Twitch Interactive, Inc., USA)")).toBeVisible();
    await expect(text.getByText("Anzeigename, E-Mail-Adresse, die URL Ihres Profilbilds, Ihre Benutzerkennung bei diesem Anbieter")).toBeVisible();
    await expect(text.getByText("Stand dieser Datenschutzerklärung: Dezember 2026.")).toBeVisible();
    await expect(text.getByText("Außerdem merkt sich Ihr Konto die Versionsnummer des neuesten Releases, das Sie gesehen haben")).toBeVisible();
  });

  test("the Imprint and the Privacy Policy name winnies@christried.me as the contact address and no other", async ({ page }) => {
    for (const path of ["/imprint", "/privacy"]) {
      await visit(page, path);

      const text = textOf(page);
      await expect(text.getByText(CONTACT_ADDRESS).first()).toBeVisible();
      await expect(text.getByText(/@gmail\./)).toHaveCount(0);
    }
  });
});
