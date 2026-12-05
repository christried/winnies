import type { Page } from "@playwright/test";
import { waitForHydration } from "@nuxt/test-utils/e2e";
import { THEME_COOKIE } from "../../shared/constants";
import { seedWinnie } from "../support/owner-api";
import { BROKEN_RENDER_PATH } from "../support/test-pages";
import { expect, test, visit } from "./fixtures";
import { openSettingsPopover } from "./support/settings-popover";

// The error pages of spec #384 (#402, #185, #326 decisions 15 and 16): the 404 and the 500 for both sessions, and a
// failed load of the Owner's Winnies, which shows the 500 in the Workspace body.
//
// The server's 500 is reached through a page only the server under test has, whose render always fails
// (tests/support/test-pages.ts): no shipped build has it. The ref's log line is checked by the unit test of
// `server/utils/error-ref-log.ts`: the server's log is not open to a test here.

const REF = /^Error 500 · ref ([0-9A-F]{4}-[0-9A-F]{4})$/;
const SELECTION_COOKIE = "winnies:current-id";

/**
 * The 500's chip, and the ref it names.
 *
 * @param page the page on the 500
 * @returns the ref
 */
async function shownRef(page: Page): Promise<string> {
  const chip = page.getByText(REF);
  await expect(chip).toBeVisible();
  return REF.exec((await chip.textContent())!.trim())![1]!;
}

test.describe("the 404", () => {
  test("a visitor sees the address they asked for and a way home", async ({ page }) => {
    const response = await page.goto("/no-such-page/kitty");
    expect(response?.status()).toBe(404);

    await expect(page.getByRole("heading", { level: 1, name: "This page wandered off." })).toBeVisible();
    await expect(page.getByText("There’s nothing at this address. The link might have a typo.")).toBeVisible();
    await expect(page.getByText("/no-such-page/kitty", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "winnies home" })).toHaveAttribute("href", "/");
    await expect(page.getByRole("main").getByRole("link", { name: "Report an issue" })).toBeVisible();

    // The signed-out nav.
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
  });

  test("an Owner gets their Workspace as the way back, under their own nav", async ({ ownerPage }) => {
    const response = await ownerPage.goto("/no-such-page");
    expect(response?.status()).toBe(404);

    await expect(ownerPage.getByRole("heading", { level: 1, name: "This page wandered off." })).toBeVisible();
    await expect(ownerPage.getByRole("link", { name: "Go to My Winnies", exact: true })).toHaveAttribute("href", "/");

    // The no-winnies form: no current Winnie on an error page.
    const nav = ownerPage.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("button", { name: "Account, Test Owner" })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Create Winnie" })).toHaveCount(0);
  });

  test("a bad Share Link keeps its Gone state, and an API 404 stays JSON", async ({ page }) => {
    await page.goto("/shared/does-not-exist");
    await expect(page.getByText("This page wandered off.")).toHaveCount(0);

    const api = await page.request.get("/api/no-such-route");
    expect(api.status()).toBe(404);
    expect(api.headers()["content-type"]).toContain("application/json");
  });
});

test.describe("the 500", () => {
  test("a visitor sees the ref, can report it with the path, and Try again loads the address again", async ({ page }) => {
    const response = await page.goto(BROKEN_RENDER_PATH);
    expect(response?.status()).toBe(500);
    await expect(page.getByRole("heading", { level: 1, name: "Something broke on our side." })).toBeVisible();
    const ref = await shownRef(page);

    const report = new URL((await page.getByRole("main").getByRole("link", { name: "Report an issue" }).getAttribute("href"))!);
    expect(report.origin + report.pathname).toBe("https://github.com/christried/winnies/issues/new");
    expect(report.searchParams.get("title")).toContain(ref);
    expect(report.searchParams.get("body")).toContain(ref);
    expect(report.searchParams.get("body")).toContain(BROKEN_RENDER_PATH);

    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();

    // The server still fails, so the reload lands on the 500 again, with a ref of its own.
    await waitForHydration(page, BROKEN_RENDER_PATH, "hydration");
    const reloaded = page.waitForResponse(answer => new URL(answer.url()).pathname === BROKEN_RENDER_PATH);
    await page.getByRole("button", { name: "Try again" }).click();
    expect((await reloaded).status()).toBe(500);
    await expect.poll(() => shownRef(page)).not.toBe(ref);
  });

  test("an Owner sees it under their own nav", async ({ ownerPage }) => {
    const response = await ownerPage.goto(BROKEN_RENDER_PATH);
    expect(response?.status()).toBe(500);
    await expect(ownerPage.getByRole("heading", { level: 1, name: "Something broke on our side." })).toBeVisible();
    await shownRef(ownerPage);

    const nav = ownerPage.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("button", { name: "Account, Test Owner" })).toBeVisible();
  });
});

test.describe("the theme popover on an error page", () => {
  test("an Owner's Reduce motion is saved as the Preference and takes effect at once", async ({ ownerPage }) => {
    await ownerPage.goto("/no-such-page");
    await waitForHydration(ownerPage, "/no-such-page", "hydration");
    const html = ownerPage.locator("html");
    await expect(html).not.toHaveAttribute("data-motion");

    const popover = await openSettingsPopover(ownerPage);
    const motion = popover.getByRole("switch", { name: "Reduce motion" });
    await expect(motion).toHaveAttribute("aria-checked", "false");
    const saved = ownerPage.waitForResponse(response => response.url().endsWith("/api/user/motion") && response.ok());
    await motion.click();
    await expect(html).toHaveAttribute("data-motion", "reduce");
    await expect(motion).toHaveAttribute("aria-checked", "true");
    await saved;

    // The account has it: the Workspace is rendered with it.
    await visit(ownerPage, "/");
    await expect(html).toHaveAttribute("data-motion", "reduce");
  });

  test("with the device asking for reduced motion, the switch is on, locked and says why", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/no-such-page");
    await waitForHydration(page, "/no-such-page", "hydration");

    const popover = await openSettingsPopover(page);
    const motion = popover.getByRole("switch", { name: "Reduce motion" });
    await expect(motion).toHaveAttribute("aria-checked", "true");
    await expect(motion).toBeDisabled();
    await expect(popover.getByText("Your device asks for reduced motion.")).toBeVisible();
  });
});

test.describe("a cookie nobody can read", () => {
  // Not valid percent-encoding: decoding it throws.
  const MALFORMED = "%E0%A4%A";

  test("a malformed selection cookie is ignored: a visitor's page and an Owner's Workspace render", async ({ page, ownerPage, baseURL }) => {
    await page.context().addCookies([
      { name: SELECTION_COOKIE, value: MALFORMED, url: baseURL! },
    ]);
    const response = await page.goto("/changelog");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Something broke on our side." })).toHaveCount(0);

    await seedWinnie(ownerPage.request, { name: "Still here" });
    await ownerPage.context().addCookies([
      { name: SELECTION_COOKIE, value: MALFORMED, url: baseURL! },
    ]);
    const workspace = await ownerPage.goto("/");
    expect(workspace?.status()).toBe(200);
    await waitForHydration(ownerPage, "/", "hydration");
    // No selection that can be read: the Workspace falls back to the Owner's Winnie.
    await expect(ownerPage.getByText("Still here").first()).toBeVisible();
  });

  test("a malformed theme cookie is ignored: the page renders with Match system", async ({ page, baseURL }) => {
    await page.context().addCookies([
      { name: THEME_COOKIE, value: MALFORMED, url: baseURL! },
    ]);
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    expect(await response!.text()).not.toMatch(/<html[^>]*data-theme=/);
  });
});

test("a failed load of the Winnies shows the 500 in the Workspace, and Try again brings back the selected Winnie", async ({ ownerPage, baseURL }) => {
  const kept = await seedWinnie(ownerPage.request, { name: "Kept selection" });
  await seedWinnie(ownerPage.request, { name: "Newest Winnie" });
  await ownerPage.context().addCookies([
    { name: SELECTION_COOKIE, value: kept.id, url: baseURL! },
  ]);

  // The Winnies load in the browser when the Workspace is reached by client navigation from a page without them.
  await visit(ownerPage, `/shared/${kept.shareSlug}`);
  await ownerPage.route("**/api/winnies", route => route.fulfill({
    status: 500,
    json: { message: "down" },
  }));
  await ownerPage.evaluate(async () => {
    await (window as unknown as { useNuxtApp: () => { $router: { push: (to: string) => Promise<unknown> } } }).useNuxtApp().$router.push("/");
  });

  const main = ownerPage.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Something broke on our side." })).toBeVisible();
  await expect(main.getByText("Error 500", { exact: true })).toBeVisible();
  await expect(ownerPage.getByText("Welcome")).toHaveCount(0);

  await ownerPage.unroute("**/api/winnies");
  await main.getByRole("button", { name: "Try again" }).click();

  await expect(ownerPage.getByRole("heading", { name: "Something broke on our side." })).toHaveCount(0);
  await expect(ownerPage.getByText("Kept selection").first()).toBeVisible();
  await expect(ownerPage.getByText("Newest Winnie")).toHaveCount(0);
  const cookies = await ownerPage.context().cookies();
  expect(cookies.find(cookie => cookie.name === SELECTION_COOKIE)?.value).toBe(kept.id);
});
