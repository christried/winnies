import type { Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";

// The Imprint and the Privacy Policy (#534, spec #518): on Winnies itself at `/imprint` and `/privacy`, in the
// Changelog's look with its nav and footer, signed in or out. The footer's links open them in the same tab. The texts
// are the files this repository ships, `content/legal/*.md`, in German: the text is marked `lang="de"`, the tab title
// stays English. That both are kept out of search is the text tags' spec.

const PAGES = [
  { link: "Imprint", path: "/imprint", heading: "Impressum" },
  { link: "Privacy Policy", path: "/privacy", heading: "Datenschutzerklärung" },
] as const;

/**
 * Checks the page a footer link opened: its address, its German text in the Changelog's frame, and the tab title.
 * @param page the browser page
 * @param legal the page that should be open
 */
async function expectLegalPage(page: Page, legal: (typeof PAGES)[number]) {
  await expect(page).toHaveURL(legal.path);
  const text = page.getByRole("main").getByRole("article");
  await expect(text.getByRole("heading", { level: 1, name: legal.heading })).toBeVisible();
  await expect(text).toHaveAttribute("lang", "de");
  await expect(page).toHaveTitle(new RegExp(`^${legal.link} · `));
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
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
  });

  test(`signed in, the footer's ${legal.link} opens ${legal.path} in the same tab`, async ({ ownerPage: page }) => {
    await visit(page, "/changelog");

    await page.getByRole("contentinfo").getByRole("link", { name: legal.link, exact: true }).click();

    await expectLegalPage(page, legal);
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Sign in with Discord" })).toHaveCount(0);
  });
}

test("the Imprint, opened by its address, shows its text from the server", async ({ page }) => {
  await visit(page, "/imprint");

  const text = page.getByRole("main").getByRole("article");
  await expect(text.getByRole("heading", { level: 2, name: "Angaben gemäß § 5 DDG" })).toBeVisible();
  await expect(text.getByRole("heading", { level: 2, name: "Verbraucherstreitbeilegung" })).toBeVisible();
});

test("the Privacy Policy, opened by its address, shows its sections up to its date", async ({ page }) => {
  await visit(page, "/privacy");

  const text = page.getByRole("main").getByRole("article");
  await expect(text.getByRole("heading", { level: 2, name: "1. Verantwortlicher" })).toBeVisible();
  await expect(text.getByRole("heading", { level: 2, name: "15. Stand" })).toBeVisible();
  // A cookie's name is shown as it is set: its two leading underscores are not read as markdown's bold (#535).
  await expect(text.getByText("„__Secure-better-auth.session_token“")).toBeVisible();
  await expect(text.getByText("Stand dieser Datenschutzerklärung: Dezember 2026.")).toBeVisible();
});
