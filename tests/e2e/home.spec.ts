import type { Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Landing for a signed-in Owner (#533, spec #518): `/` is their Workspace, so their Landing is at `/home`. Every
// wordmark and every footer's Home link lead there, and "My Winnies" leads back to the Workspace, on the Winnie that
// was selected. A visitor's Landing stays `/`: `/home` sends them there, and their wordmarks and Home links lead to `/`.
// That `/home` is kept out of search is the text tags' spec.

const HEADLINE = "Challenge runs, but make it a party.";
const FIRST = "Soulslike marathon";
const SECOND = "Cozy Sunday";

const wordmark = (page: Page) => page.getByRole("link", { name: "winnies, home" });
const footerHome = (page: Page) => page.getByRole("contentinfo").getByRole("link", { name: "Home", exact: true });

test("signed in, the wordmark leads to /home, which shows the Landing with My Winnies, and that leads back to the selected Winnie", async ({ ownerPage }) => {
  await ownerPage.setViewportSize({ width: 1280, height: 800 });
  await seedWinnie(ownerPage.request, { name: FIRST });
  await seedWinnie(ownerPage.request, { name: SECOND });
  await visit(ownerPage, "/");

  // Select the Winnie the Workspace did not open with, so "the one that was selected" is a choice, not the default.
  const trigger = ownerPage.getByRole("button", { name: /^Switch Winnie, / });
  const other = (await trigger.getAttribute("aria-label")) === `Switch Winnie, ${FIRST}`
    ? SECOND
    : FIRST;
  await trigger.click();
  await ownerPage.getByRole("menu").getByRole("menuitem", {
    name: new RegExp(other),
  }).click();
  await expect(ownerPage.getByRole("heading", { level: 1, name: other, exact: true })).toBeVisible();

  await expect(wordmark(ownerPage)).toHaveAttribute("href", "/home");
  await wordmark(ownerPage).click();
  await expect(ownerPage).toHaveURL(/\/home$/);

  // The Landing, with the Owner's nav: the section links, My Winnies, the theme control and the avatar.
  const banner = ownerPage.getByRole("banner");
  const main = ownerPage.getByRole("main");
  await expect(main.getByText(HEADLINE)).toBeVisible();
  await expect(wordmark(ownerPage)).toHaveAttribute("href", "/home");
  for (const name of [
    "Home",
    "How it works",
    "Example run",
    "Get started",
  ])
    await expect(banner.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(banner.getByRole("button", { name: "Settings" })).toBeVisible();
  await expect(banner.getByRole("button", { name: /^Account, / })).toBeVisible();
  for (const name of [/^Switch Winnie/, "Create Winnie", "Share"])
    await expect(banner.getByRole("button", { name })).toHaveCount(0);

  // My Winnies where a visitor has the sign-ins: the nav, the hero and the final call.
  await expect(ownerPage.getByRole("button", { name: /^Sign in/ })).toHaveCount(0);
  const places = [
    banner,
    main.getByRole("region", { name: "winnies", exact: true }),
    main.getByRole("region", { name: "Your first Winnie is 30 seconds away" }),
  ];
  for (const place of places)
    await expect(place.getByRole("link", { name: "My Winnies" })).toHaveAttribute("href", "/");

  await banner.getByRole("link", { name: "My Winnies" }).click();
  await expect(ownerPage).toHaveURL(/\/$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: other, exact: true })).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: `Switch Winnie, ${other}` })).toBeVisible();
});

test("signed in, the section links work on /home as on /", async ({ ownerPage }) => {
  await ownerPage.setViewportSize({ width: 1280, height: 800 });
  await visit(ownerPage, "/home");
  const nav = ownerPage.getByRole("navigation", { name: "Main" });

  await nav.getByRole("link", { name: "Example run", exact: true }).click();
  await expect(ownerPage).toHaveURL(/\/home#example-run$/);
  await expect(ownerPage.locator("#example-run")).toBeFocused();
  await expect(nav.getByRole("link", { name: "Example run", exact: true })).toHaveAttribute("aria-current", "location");

  await nav.getByRole("link", { name: "Home", exact: true }).click();
  await expect(ownerPage).toHaveURL(/\/home$/);
  await expect.poll(() => ownerPage.evaluate(() => window.scrollY)).toBe(0);
});

test("signed in, the Changelog's and the Shared View's wordmarks and every footer's Home lead to /home", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: FIRST });

  for (const path of [
    "/",
    "/home",
    "/changelog",
    "/imprint",
    "/privacy",
    sharePath(winnie),
  ]) {
    await visit(ownerPage, path);
    await expect(wordmark(ownerPage), `the wordmark of ${path}`).toHaveAttribute("href", "/home");
    await expect(footerHome(ownerPage), `the footer of ${path}`).toHaveAttribute("href", "/home");
    // Home is the footer's first link.
    await expect(ownerPage.getByRole("contentinfo").getByRole("link").first()).toHaveText("Home");
  }

  await footerHome(ownerPage).click();
  await expect(ownerPage).toHaveURL(/\/home$/);
  await expect(ownerPage.getByRole("main").getByText(HEADLINE)).toBeVisible();
});

test("signed out, every wordmark and every footer's Home lead to /", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: FIRST });

  for (const path of [
    "/",
    "/changelog",
    "/imprint",
    "/privacy",
    sharePath(winnie),
  ]) {
    await visit(page, path);
    await expect(wordmark(page), `the wordmark of ${path}`).toHaveAttribute("href", "/");
    await expect(footerHome(page), `the footer of ${path}`).toHaveAttribute("href", "/");
  }
});

test("signed out, /home lands on /, the visitor's Landing", async ({ page }) => {
  // The server answers with the redirect itself: no Landing for an Owner is served to a visitor.
  const answer = await page.request.get("/home", { maxRedirects: 0 });
  expect(answer.status()).toBe(302);
  expect(answer.headers().location).toBe("/");

  await page.goto("/home");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("main").getByText(HEADLINE)).toBeVisible();
  await expect(page.getByRole("banner").getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "My Winnies" })).toHaveCount(0);
});

test("signed in, Sign out on /home leaves the visitor's Landing at /", async ({ ownerPage }) => {
  await visit(ownerPage, "/home");

  await ownerPage.getByRole("banner").getByRole("button", { name: /^Account, / }).click();
  await ownerPage.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(ownerPage).toHaveURL(/\/$/);
  await expect(ownerPage.getByRole("banner").getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
});
