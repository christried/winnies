import type { Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";
import { servedHtml } from "./support/served-html";

// The Landing (#458, spec #456, frame 19a): `/` is one route with two surfaces, and the server picks one by the
// session. A visitor gets the Landing, an Owner the Workspace, each in the first HTML. Sign-in from the Landing cannot
// reach Discord here, so the browser's trip to Discord is held: the button's redirecting state and the one request to
// Discord are what a visitor can see of the start of a sign-in.

const HEADLINE = "Challenge runs, but make it a party.";
const DISCORD = "https://discord.com/**";

/**
 * Holds every request to Discord, so the page stays on its redirecting state.
 * @param page the signed-out page
 * @returns the number of times the browser went to Discord so far
 */
async function holdDiscord(page: Page) {
  let visits = 0;
  await page.route(DISCORD, () => {
    visits++;
  });
  return () => visits;
}

test("signed out, / serves the Landing in the first HTML", async ({ page }) => {
  const html = await servedHtml(page, "/");

  expect(html).toContain(HEADLINE);
  expect(html).toContain("aria-label=\"winnies home\"");
  // The Workspace's nav is not in it.
  expect(html).not.toContain("winnies, go to your Workspace");
});

test("signed in, / serves the Workspace and not the Landing", async ({ ownerPage }) => {
  const html = await servedHtml(ownerPage, "/");

  expect(html).not.toContain(HEADLINE);
  expect(html).toContain("winnies, go to your Workspace");
});

test("the Landing shows its nav, its hero and its footer, and no Workspace controls", async ({ page }) => {
  await visit(page, "/");

  const banner = page.getByRole("banner");
  await expect(banner.getByRole("link", { name: "winnies home" })).toHaveAttribute("href", "/");
  await expect(banner.getByRole("button", { name: /^Theme: / })).toBeVisible();
  await expect(banner.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();

  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
  await expect(main.getByText(HEADLINE)).toBeVisible();
  await expect(main.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();

  const footer = page.getByRole("contentinfo");
  for (const name of [
    "Imprint",
    "Privacy Policy",
    "Changelog",
    "GitHub",
  ])
    await expect(footer.getByRole("link", { name })).toBeVisible();
  await expect(footer.getByText(/^winnies v\d+\.\d+\.\d+/)).toBeVisible();

  await expect(page.getByRole("button", { name: /^Account/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create Winnie" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Report an issue" })).toHaveCount(0);
  await expect(page).toHaveTitle("Winnies");
  await expect(page.locator("link[rel=icon]")).toHaveAttribute("href", /\/favicon\.svg$/);
});

test("no Twitch button and none of the banned words", async ({ page }) => {
  await visit(page, "/");

  const text = await page.locator("#__nuxt").textContent();
  expect(text ?? "").not.toMatch(/twitch|\bfree\b|\bbeta\b|\bsoon\b|desktop only|a day\b/i);
});

for (const place of ["banner", "main"] as const) {
  test(`Sign in with Discord in the ${place === "banner"
    ? "nav"
    : "hero"} starts the sign-in and shows the redirecting state`, async ({ page }) => {
    const visits = await holdDiscord(page);
    await visit(page, "/");

    await page.getByRole(place).getByRole("button", { name: "Sign in with Discord" }).click();

    await expect(page.getByRole(place).getByRole("button", { name: "Redirecting to Discord…" })).toBeVisible();
    await expect.poll(visits).toBe(1);
  });
}

test("the Landing's controls are reached by keyboard in reading order", async ({ page }) => {
  await visit(page, "/");

  const order = [
    page.getByRole("banner").getByRole("link", { name: "winnies home" }),
    page.getByRole("banner").getByRole("button", { name: /^Theme: / }),
    page.getByRole("banner").getByRole("button", { name: "Sign in with Discord" }),
    page.getByRole("main").getByRole("button", { name: "Sign in with Discord" }),
    page.getByRole("main").getByRole("switch", { name: "Autoplay" }),
    page.getByRole("contentinfo").getByRole("link", { name: "Imprint" }),
  ];
  for (const control of order) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
    // A visible focus ring: the 3px outline of `--focus-width`.
    expect(await control.evaluate(element => getComputedStyle(element).outlineWidth)).toBe("3px");
  }
});
