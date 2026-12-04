import type { Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";

// The Changelog (#465, frame CL-a, #190): one content file per release, newest first with Latest on the first, What's
// next? above them, and a header with Sign in with Discord or "Open Workspace". It reads the files this repository
// ships: `content/releases/*.md` and `content/whats-next.md`.

test("lists the releases newest first, under What's next?, with Latest on the first only", async ({ page }) => {
  await visit(page, "/changelog");

  const main = page.getByRole("main");
  const sections = main.getByRole("heading", { level: 2 });
  await expect(sections.first()).toHaveText("What’s next?");

  // Every release card, in the page's order: a region named by its version, its anchor the version too.
  const cards = main.getByRole("region").filter({
    hasNot: page.getByRole("heading", { name: "What’s next?" }),
  });
  const versions = await cards.evaluateAll(sections => sections.map(section => section.id));
  for (const version of versions)
    await expect(main.getByRole("region", { name: version, exact: true })).toHaveAttribute("id", version);
  expect(versions.length).toBeGreaterThan(0);
  expect(versions).toEqual(versions.toSorted((a, b) => b.localeCompare(a, undefined, { numeric: true })));

  const latest = main.getByText("Latest", { exact: true });
  await expect(latest).toHaveCount(1);
  const first = main.getByRole("region", { name: versions[0] });
  await expect(first.getByText("Latest", { exact: true })).toBeVisible();
});

test("shows 0.9.0 with its date as dd.mm.yy in a time element, no name and its notes", async ({ page }) => {
  await visit(page, "/changelog");

  const release = page.getByRole("region", { name: "0.9.0", exact: true });
  await expect(release).toHaveAttribute("id", "0.9.0");
  await expect(release.locator("time")).toHaveText("11.09.26");
  await expect(release.locator("time")).toHaveAttribute("datetime", "2026-09-11");
  await expect(release.getByText("The first public release.")).toBeVisible();
  await expect(release.getByRole("heading", { level: 3, name: "Added" })).toBeVisible();
});

test("What's next? is a card with its three items", async ({ page }) => {
  await visit(page, "/changelog");

  const card = page.getByRole("region", { name: "What’s next?" });
  await expect(card.getByRole("listitem")).toHaveText([
    /^Play this myself!/,
    /^Overlay settings\./,
    /^"Still running\?"/,
  ]);
});

test("never says beta", async ({ page }) => {
  await visit(page, "/changelog");

  await expect(page.locator("body")).not.toContainText(/beta/i);
});

test("signed out, the header shows Sign in with Discord and the wordmark leads to /", async ({ page }) => {
  await visit(page, "/changelog");

  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Open Workspace" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: /^winnies/ })).toHaveAttribute("href", "/");
});

test("signed in, the header shows one Open Workspace to / and no account menu", async ({ ownerPage }) => {
  await visit(ownerPage, "/changelog");

  const nav = ownerPage.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Open Workspace" })).toHaveAttribute("href", "/");
  await expect(nav.getByRole("button", { name: "Sign in with Discord" })).toHaveCount(0);
  await expect(nav.getByRole("button", { name: /^Account/ })).toHaveCount(0);

  await nav.getByRole("link", { name: "Open Workspace" }).click();
  await expect(ownerPage).toHaveURL(/\/$/);
});

test("Found a bug? Tell GitHub opens a new issue in a new tab", async ({ page }) => {
  await visit(page, "/changelog");

  const link = page.getByRole("link", { name: "Found a bug? Tell GitHub" });
  await expect(link).toHaveAttribute("href", "https://github.com/christried/winnies/issues/new/choose");
  await expect(link).toHaveAttribute("target", "_blank");
});

test("Boop Winniebert by keyboard after the header: Enter and Space show Cheer, then Ready again", async ({ page }) => {
  await visit(page, "/changelog");

  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Sign in with Discord" }).focus();
  await page.keyboard.press("Tab");
  const boop = page.getByRole("region", { name: "Changelog" }).getByRole("button", { name: "Boop Winniebert" });
  await expect(boop).toBeFocused();
  expect(await boop.evaluate(element => getComputedStyle(element).outlineWidth)).toBe("3px");
  // He rests in Ready, not CL-a's Cheer, so a boop shows (docs/design-deviations.md).
  const face = boop.locator("[data-winniebert]");
  await expect(face).toHaveAttribute("data-mood", "ready");

  for (const key of ["Enter", "Space"]) {
    await page.keyboard.press(key);
    await expect(face).toHaveAttribute("data-mood", "cheer");
    await expect(face).toHaveAttribute("data-mood", "ready", { timeout: 4000 });
  }
});

// The failure state (#467, frame CL-b, #190): when the content cannot be loaded at run time, the Changelog shows its
// own card and not the 404 or 500 page. A full load renders on the server, so the failure shows on a client-side
// navigation: the footer's Changelog link from the Landing, with Nuxt Content's requests from the browser blocked.
const CONTENT = "**/__nuxt_content/**";

/**
 * Goes from the Landing to the Changelog by the footer's link while the content requests fail.
 * @param page the page
 */
async function openChangelogOffline(page: Page) {
  await visit(page, "/");
  await page.route(CONTENT, route => route.abort("internetdisconnected"));
  await page.getByRole("contentinfo").getByRole("link", { name: "Changelog" }).click();
  await expect(page).toHaveURL(/\/changelog$/);
}

test("with the content request blocked, the Changelog shows its failure state, and Try again loads the releases", async ({ page }) => {
  await openChangelogOffline(page);

  const card = page.getByRole("main").getByRole("region", { name: "Changelog not found" });
  await expect(card).toBeVisible();
  await expect(page.getByRole("heading", { name: "This page wandered off." })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Something broke on our side." })).toHaveCount(0);
  await expect(card.getByRole("link", { name: "Back to winnies" })).toHaveAttribute("href", "/");
  // No file-name chip and no link to release notes on GitHub (#190).
  await expect(card).not.toContainText("CHANGELOG.md");
  await expect(card.getByRole("link", { name: /GitHub/ })).toHaveCount(0);
  await expect(card.getByRole("status")).toHaveText("");

  await page.unroute(CONTENT);
  await card.getByRole("button", { name: "Try again" }).click();

  await expect(card).toHaveCount(0);
  await expect(page.getByRole("region", { name: "0.9.0", exact: true })).toBeVisible();
});

test("a second failure says Still nothing, and a later Try again still loads", async ({ page }) => {
  await openChangelogOffline(page);

  const card = page.getByRole("main").getByRole("region", { name: "Changelog not found" });
  const tryAgain = card.getByRole("button", { name: "Try again" });
  await tryAgain.click();
  await expect(card.getByRole("status")).toHaveText("Still nothing…");
  await expect(tryAgain).toBeEnabled();

  await page.unroute(CONTENT);
  await tryAgain.click();
  await expect(page.getByRole("region", { name: "0.9.0", exact: true })).toBeVisible();
});

test("Back to winnies leads to /", async ({ page }) => {
  await openChangelogOffline(page);

  await page.getByRole("link", { name: "Back to winnies" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("the failure state holds at 390 px with no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openChangelogOffline(page);

  await expect(page.getByRole("region", { name: "Changelog not found" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeInViewport();
  const { client, scroll } = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(scroll, "the page scrolls sideways").toBeLessThanOrEqual(client);
});
