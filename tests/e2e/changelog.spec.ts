import type { Page } from "@playwright/test";
import { MOTION_COOKIE } from "../../shared/constants";
import { expect, test, visit } from "./fixtures";
import { holdProvider } from "./support/providers";
import { pickLanguage } from "./support/settings-popover";

// The Changelog (#465, frame CL-a, #190): one content file per release, newest first with Latest on the first, What's
// next? above them, and a header with Sign in (a menu with Discord and Twitch) or "My Winnies". It reads the files
// this repository ships: `content/releases/*.md` and `content/whats-next.md`.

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

test("shows 0.9.0 \"Go Live\" with its date in English's form in a time element and its notes", async ({ page }) => {
  await visit(page, "/changelog");

  const release = page.getByRole("region", { name: "0.9.0", exact: true });
  await expect(release).toHaveAttribute("id", "0.9.0");
  await expect(release.getByText("Go Live", { exact: true })).toBeVisible();
  await expect(release.locator("time")).toHaveText("11/09/26");
  await expect(release.locator("time")).toHaveAttribute("datetime", "2026-09-11");
  await expect(release.getByText("The first public release.")).toBeVisible();
  await expect(release.getByRole("heading", { level: 3, name: "Added" })).toBeVisible();
});

test("shows 1.5.0 \"Make it yours\" as Latest above 1.4.0 \"Notes\"", async ({ page }) => {
  await visit(page, "/changelog");

  const main = page.getByRole("main");
  const versions = await main.getByRole("region").filter({
    hasNot: page.getByRole("heading", { name: "What’s next?" }),
  }).evaluateAll(sections => sections.map(section => section.id));
  expect(versions.slice(0, 12)).toEqual([
    "1.5.0",
    "1.4.0",
    "1.3.0",
    "1.2.1",
    "1.2.0",
    "1.1.4",
    "1.1.3",
    "1.1.2",
    "1.1.1",
    "1.1.0",
    "1.0.0",
    "0.9.0",
  ]);

  const latest = main.getByRole("region", { name: "1.5.0", exact: true });
  await expect(latest.getByText("Make it yours", { exact: true })).toBeVisible();
  await expect(latest.getByText("Latest", { exact: true })).toBeVisible();
  const previous = main.getByRole("region", { name: "1.4.0", exact: true });
  await expect(previous.getByText("Notes", { exact: true })).toBeVisible();
  await expect(previous.getByText("Latest", { exact: true })).toHaveCount(0);
  await expect(main.getByRole("region", { name: "1.3.0", exact: true }).getByText("Hello, Twitch", { exact: true })).toBeVisible();
  await expect(main.getByRole("region", { name: "1.2.1", exact: true }).getByText("Polish", { exact: true })).toBeVisible();
  await expect(main.getByRole("region", { name: "1.2.0", exact: true }).getByText("Auf Deutsch", { exact: true })).toBeVisible();
  await expect(main.getByRole("region", { name: "1.1.4", exact: true }).getByText("Front door", { exact: true })).toBeVisible();
  await expect(main.getByRole("region", { name: "1.1.3", exact: true }).getByText("Snappy", { exact: true })).toBeVisible();
  await expect(main.getByRole("region", { name: "1.1.3", exact: true }).getByText("Latest", { exact: true })).toHaveCount(0);
});

test("shows 1.0.0 \"Winniebert\" above 0.9.0, with the line about the OBS source", async ({ page }) => {
  await visit(page, "/changelog");

  const main = page.getByRole("main");
  const versions = await main.getByRole("region").filter({
    hasNot: page.getByRole("heading", { name: "What’s next?" }),
  }).evaluateAll(sections => sections.map(section => section.id));
  expect(versions.slice(10, 12)).toEqual(["1.0.0", "0.9.0"]);

  const release = main.getByRole("region", { name: "1.0.0", exact: true });
  await expect(release.getByText("Winniebert", { exact: true })).toBeVisible();
  await expect(main.getByRole("region", { name: "0.9.0", exact: true }).getByText("Latest", { exact: true })).toHaveCount(0);
  await expect(release.getByText("Overlay already in OBS? Set its browser source to 1920 × 1080.")).toBeVisible();
  // The day is the release process's to set: whatever it is, the card shows a calendar day, two digits each, in English's form.
  await expect(release.locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
  await expect(release.locator("time")).toHaveText(/^\d{2}\/\d{2}\/\d{2}$/);
});

// Deutsch (spec #483, #547): the frame speaks the reader's language, the release notes and What's next? stay English, and
// the dates take German's form.
test("choosing Deutsch turns the Changelog's frame German in place and leaves the notes English", async ({ page }) => {
  await visit(page, "/changelog");
  await pickLanguage(page, "Deutsch");

  const hero = page.getByRole("region", { name: "Changelog", exact: true });
  await expect(hero.getByText("Alles Neue in Winnies, das Neueste zuerst.")).toBeVisible();
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 2 }).first()).toHaveText("Was kommt als Nächstes?");
  await expect(main.getByText("Neueste", { exact: true })).toHaveCount(1);
  await expect(main.getByText("Latest", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Fehler gefunden? Sag’s mir auf GitHub" })).toHaveAttribute("target", "_blank");
  const rail = page.getByRole("navigation", { name: "Versionen" });
  await expect(rail.getByRole("link").first()).toHaveText(/^Was kommt als Nächstes\?Demnächst$/);
  await expect(page.getByRole("complementary", { name: "Auf dieser Seite" })).toBeVisible();

  // The notes and What's next? stay English, declared as such; the dates follow the language.
  const release = main.getByRole("region", { name: "0.9.0", exact: true });
  await expect(release.getByText("The first public release.")).toBeVisible();
  await expect(release.locator("[data-changelog-notes]")).toHaveAttribute("lang", "en");
  await expect(release.locator("time")).toHaveText("11.09.26");
  await expect(release.locator("time")).toHaveAttribute("datetime", "2026-09-11");
  await expect(rail.getByRole("link", { name: /^0\.9\.0/ })).toHaveText("0.9.0Go Live11.09.26");
  await expect(main.getByRole("region", { name: "Was kommt als Nächstes?" }).getByText("Three things are on the way, without dates.")).toBeVisible();

  // The copy link says "Kopiert!" and copies the same address.
  const origin = new URL(page.url()).origin;
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await release.getByRole("button", { name: "Link zu 0.9.0 kopieren" }).click();
  await expect(release.getByRole("button", { name: "Kopiert!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}/changelog#0.9.0`);
});

test("the Changelog stays German after a reload, from the server on", async ({ page }) => {
  await visit(page, "/changelog");
  await pickLanguage(page, "Deutsch");
  await expect(page.getByText("Alles Neue in Winnies, das Neueste zuerst.")).toBeVisible();

  await page.reload();

  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.getByText("Alles Neue in Winnies, das Neueste zuerst.")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Versionen" })).toBeVisible();
});

test("What's next? is a card with its three items", async ({ page }) => {
  await visit(page, "/changelog");

  const card = page.getByRole("region", { name: "What’s next?" });
  await expect(card.getByText("Three things are on the way, without dates.")).toBeVisible();
  await expect(card.getByRole("listitem")).toHaveText([
    /^Overlay settings\./,
    /^"Still running\?"/,
    /^Game Modes\..*Confirmation.*Gauntlet.*Timeboxed.*Cursed/,
  ]);
});

test("never says beta or free", async ({ page }) => {
  await visit(page, "/changelog");

  await expect(page.locator("body")).not.toContainText(/\bbeta\b|\bfree\b/i);
});

test("signed out, the header shows Sign in and the wordmark leads to /", async ({ page }) => {
  await visit(page, "/changelog");

  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "My Winnies" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: /^winnies/ })).toHaveAttribute("href", "/");
});

test("signed in, the header shows one My Winnies to / and no account menu", async ({ ownerPage }) => {
  await visit(ownerPage, "/changelog");

  const nav = ownerPage.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "My Winnies" })).toHaveAttribute("href", "/");
  await expect(nav.getByRole("button", { name: /^Sign in/ })).toHaveCount(0);
  await expect(nav.getByRole("button", { name: /^Account/ })).toHaveCount(0);

  await nav.getByRole("link", { name: "My Winnies" }).click();
  await expect(ownerPage).toHaveURL(/\/$/);
});

test("signed out, the header's Sign in opens a menu with both providers, and Twitch leaves for Twitch", async ({ page }) => {
  const visits = await holdProvider(page, "twitch");
  await visit(page, "/changelog");
  const nav = page.getByRole("navigation", { name: "Main" });

  // By keyboard, as the app's other menus (#575): ArrowDown opens it on Discord, ArrowDown again reaches Twitch.
  await nav.getByRole("button", { name: "Sign in", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  const menu = page.getByRole("menu", { name: "Sign in" });
  await expect(menu.getByRole("menuitem")).toHaveText([
    "Sign in with Discord",
    "Sign in with Twitch",
  ]);
  await expect(menu.getByRole("menuitem", { name: "Sign in with Discord" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");

  await expect(nav.getByRole("button", { name: "Redirecting to Twitch…" })).toHaveAttribute("aria-busy", "true");
  await expect.poll(() => visits().length).toBe(1);
  const address = visits()[0]!;
  expect(address.origin + address.pathname).toBe("https://id.twitch.tv/oauth2/authorize");
});

test("Found a bug? Tell me on GitHub opens a new issue in a new tab", async ({ page }) => {
  await visit(page, "/changelog");

  const link = page.getByRole("link", { name: "Found a bug? Tell me on GitHub" });
  await expect(link).toHaveAttribute("href", "https://github.com/christried/winnies/issues/new/choose");
  await expect(link).toHaveAttribute("target", "_blank");
});

test("Boop Winniebert by keyboard after the header: Enter and Space show Cheer, then Ready again", async ({ page }) => {
  await visit(page, "/changelog");

  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Sign in", exact: true }).focus();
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

// The rail and the links to a release (#466, frame CL-a): the rail lists What's next? and the releases, sticks while the
// page scrolls and marks the section in view; each release card copies the page's address with its anchor, as the
// Shared View's Copy link does, and such an address opens on that release.

const rail = (page: Page) => page.getByRole("navigation", { name: "Releases" });

/** A desktop window the whole rail fits in. */
const TALL = { width: 1280, height: 1200 };

/**
 * A release card's top against the viewport.
 * @param page the page
 * @param version the release
 * @returns the top in px
 */
function releaseTop(page: Page, version: string) {
  return page.evaluate(id => document.getElementById(id)!.getBoundingClientRect().top, version);
}

test("the rail goes to a release on a press, marks it current and stays in view", async ({ page }) => {
  // Tall enough for the whole rail: the press needs no scroll to reach its link first.
  await page.setViewportSize(TALL);
  await visit(page, "/changelog");

  const links = rail(page).getByRole("link");
  await expect(links.first()).toHaveText(/^What’s next\?/);
  await expect(links.first()).toHaveAttribute("aria-current", "location");

  // The scroll's end, armed before the press. A release in the middle: at the last one the page ends, and the end of
  // the cards' column pushes the sticky rail up past its 24px, so its top is no measure of the stick there.
  await page.evaluate(() => {
    (window as Window & { arrived?: Promise<void> }).arrived = new Promise<void>((resolve) => {
      addEventListener("scrollend", () => resolve(), { once: true });
    });
  });
  await rail(page).getByRole("link", { name: /^1\.1\.0/ }).click();
  // Smoothly (#571): read at once, the page is on its way, not there yet; then it arrives.
  expect(await releaseTop(page, "1.1.0")).toBeGreaterThan(page.viewportSize()!.height);
  await expect(page).toHaveURL(/\/changelog#1\.1\.0$/);
  await page.evaluate(() => (window as Window & { arrived?: Promise<void> }).arrived);
  await expect(page.getByRole("region", { name: "1.1.0", exact: true })).toBeInViewport();
  await expect(rail(page).getByRole("link", { name: /^1\.1\.0/ })).toHaveAttribute("aria-current", "location");
  await expect(rail(page).locator("[aria-current]")).toHaveCount(1);
  // Sticky: 24px under the top of the scrolled page, read where the scroll came to rest.
  expect((await page.getByRole("complementary", { name: "On this page" }).boundingBox())!.y).toBe(24);

  // Scrolled back to the top, the mark goes back to the first section.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(links.first()).toHaveAttribute("aria-current", "location");
});

for (const by of ["the device", "the Preference"] as const) {
  test(`under ${by}'s reduced motion a press on the rail jumps to the release`, async ({ page, baseURL }) => {
    await page.setViewportSize(TALL);
    if (by === "the device") {
      await page.emulateMedia({ reducedMotion: "reduce" });
    }
    else {
      await page.context().addCookies([
        { name: MOTION_COOKIE, value: "true", url: baseURL! },
      ]);
    }
    await visit(page, "/changelog");

    await rail(page).getByRole("link", { name: /^0\.9\.0/ }).click();
    // Read once, at once: a jump is there in the press's own task, a smooth scroll is not.
    const top = await releaseTop(page, "0.9.0");
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(page.viewportSize()!.height);
    await expect(page).toHaveURL(/\/changelog#0\.9\.0$/);
  });
}

test("scrolling down to a release moves the rail's current mark to it", async ({ page }) => {
  await visit(page, "/changelog");
  const current = rail(page).locator("[aria-current]");
  await expect(current).toHaveText(/^What’s next\?/);

  // The wheel, as a reader scrolls: until 1.0.0's card is at the top of the window.
  const release = page.getByRole("region", { name: "1.0.0", exact: true });
  await page.mouse.move(640, 360);
  await page.mouse.wheel(0, (await release.boundingBox())!.y);

  await expect(rail(page).getByRole("link", { name: /^1\.0\.0/ })).toHaveAttribute("aria-current", "location");
  await expect(current).toHaveCount(1);
  // The scroll alone moved the mark: no anchor was pressed.
  await expect(page).toHaveURL(/\/changelog$/);

  // On down to the page's end: the last release is the current one.
  await page.mouse.wheel(0, 100_000);
  await expect(rail(page).getByRole("link", { name: /^0\.9\.0/ })).toHaveAttribute("aria-current", "location");
  await expect(current).toHaveCount(1);
});

test("an address with a release's anchor opens on that release", async ({ page }) => {
  await visit(page, "/changelog#0.9.0");

  await expect(page.getByRole("region", { name: "0.9.0", exact: true })).toBeInViewport();
  await expect(page.getByRole("region", { name: "Changelog" })).not.toBeInViewport();
  await expect(rail(page).getByRole("link", { name: /^0\.9\.0/ })).toHaveAttribute("aria-current", "location");
});

test("a release's copy link puts the address with its anchor on the clipboard and reads Copied!", async ({ page }) => {
  await visit(page, "/changelog");
  const origin = new URL(page.url()).origin;
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });

  const release = page.getByRole("region", { name: "0.9.0", exact: true });
  await release.getByRole("button", { name: "Copy link to 0.9.0" }).click();

  await expect(release.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}/changelog#0.9.0`);
  // "Copied!" in place is the whole answer, as on the Shared View: no toast and no field.
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator("[data-release-link]")).toHaveCount(0);
  await expect(release.getByRole("button", { name: "Copy link to 0.9.0" })).toBeVisible({ timeout: 5_000 });
});

test("a clipboard that refuses leaves the release's link selected, with the Shared View's sticky error toast", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await visit(page, "/changelog");
  const link = `${new URL(page.url()).origin}/changelog#0.9.0`;

  await page.getByRole("button", { name: "Copy link to 0.9.0" }).click();

  const message = "Couldn’t copy. The link is selected: press ⌘C or Ctrl+C.";
  await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
  await expect(page.locator("[data-release-link]")).toHaveText(link);
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(link);
  await expect(page.getByRole("button", { name: "Copy link to 0.9.0" })).toBeVisible();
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

test("the failure state speaks German when Deutsch is chosen", async ({ page }) => {
  await visit(page, "/");
  await pickLanguage(page, "Deutsch");
  await page.route(CONTENT, route => route.abort("internetdisconnected"));
  await page.getByRole("contentinfo").getByRole("link", { name: "Changelog" }).click();
  await expect(page).toHaveURL(/\/changelog$/);

  const card = page.getByRole("main").getByRole("region", { name: "Changelog nicht gefunden" });
  await expect(card).toBeVisible();
  await expect(card.getByText("Wir konnten die Release Notes nicht laden. Versuch’s gleich nochmal.")).toBeVisible();
  await expect(card.getByRole("link", { name: "Zurück zu winnies" })).toHaveAttribute("href", "/");

  await card.getByRole("button", { name: "Nochmal versuchen" }).click();
  await expect(card.getByRole("status")).toHaveText("Immer noch nichts…");

  await page.unroute(CONTENT);
  await card.getByRole("button", { name: "Nochmal versuchen" }).click();
  await expect(page.getByRole("region", { name: "0.9.0", exact: true })).toBeVisible();
});

test("Back to winnies leads to /", async ({ page }) => {
  await openChangelogOffline(page);

  await page.getByRole("link", { name: "Back to winnies" }).click();
  await expect(page).toHaveURL(/\/$/);
});
