import type { Page } from "@playwright/test";
import type { SeededWinnie } from "../support/owner-api";
import { MOTION_COOKIE, THEME_COOKIE } from "../../shared/constants";
import { seedWinnie } from "../support/owner-api";
import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { countRain } from "./support/particles";
import { saveToAccount } from "./support/preference";
import { answered } from "./support/rows";
import { openingTag, servedHtml, servedThemeOf } from "./support/served-html";
import { pickTheme } from "./support/settings-popover";

// The Preference rule (#391; #326, decisions 1 and 3). Signed in, the account decides theme and Reduce motion and
// the cookies only mirror it; signed out, the cookies decide. The Complete celebration, on the Workspace and on
// the Overlay, respects the Preference as well as the device. What a page is rendered with is read from the
// served HTML (`request.get`), which is what a browser gets before any script runs: no flash.

/** What the server rendered on <html> for a path: `data-theme` (undefined for System) and whether motion is reduced. */
async function served(page: Page, path: string) {
  const html = await servedHtml(page, path);
  return {
    theme: servedThemeOf(html),
    reduced: openingTag(html, "html").includes("data-motion=\"reduce\""),
  };
}

/** The Preference cookies the browser holds, as their raw values. */
async function preferenceCookies(page: Page) {
  const cookies = await page.context().cookies();
  return {
    theme: cookies.find(cookie => cookie.name === THEME_COOKIE)?.value,
    reduceMotion: cookies.find(cookie => cookie.name === MOTION_COOKIE)?.value,
  };
}

test("a choice made signed out holds between visits, is replaced by the account's at sign-in and stays replaced after sign-out", async ({ page, context, owner, ownerPage, baseURL }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: "Preference test Winnie" });
  const sharedView = sharePath(winnie);
  await saveToAccount(ownerPage, { theme: "light", reduceMotion: false });

  // Signed out: the theme chosen in the popover, Reduce motion by its cookie (the device-free switch is covered in theme.spec.ts).
  await context.addCookies([
    { name: MOTION_COOKIE, value: "true", url: baseURL! },
  ]);
  await visit(page, sharedView);
  await pickTheme(page, "Dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  // The next visit, still signed out
  expect(await served(page, sharedView)).toEqual({ theme: "dark", reduced: true });
  expect(await served(page, "/")).toEqual({ theme: "dark", reduced: true });

  // Signing in: the same browser now holds the Owner's session
  await context.addCookies(owner.cookies);
  expect(await served(page, "/")).toEqual({ theme: "light", reduced: false });
  await visit(page, "/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).not.toHaveAttribute("data-motion");
  expect(await preferenceCookies(page)).toEqual({ theme: "light", reduceMotion: "false" });

  // Signing out: the browser is left with the account's Preference, not with the choice made before
  expect((await page.request.post("/api/auth/sign-out", {
    headers: { origin: baseURL! },
    data: {},
  })).ok()).toBe(true);
  await visit(page, "/");
  await expect(page.getByRole("banner").getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  expect(await served(page, "/")).toEqual({ theme: "light", reduced: false });
  expect(await served(page, sharedView)).toEqual({ theme: "light", reduced: false });
});

test("a stale cookie never outranks the account, and the page load rewrites it", async ({ ownerPage, baseURL }) => {
  await saveToAccount(ownerPage, { theme: "dark", reduceMotion: true });
  await ownerPage.context().addCookies([
    { name: THEME_COOKIE, value: "light", url: baseURL! },
    { name: MOTION_COOKIE, value: "false", url: baseURL! },
  ]);

  expect(await served(ownerPage, "/")).toEqual({ theme: "dark", reduced: true });
  await visit(ownerPage, "/");
  await expect(ownerPage.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(ownerPage.locator("html")).toHaveAttribute("data-motion", "reduce");
  expect(await preferenceCookies(ownerPage)).toEqual({ theme: "dark", reduceMotion: "true" });
});

test("a Preference saved in a browser that holds a cached session is what its next page load gets", async ({ ownerPage }) => {
  // Better Auth caches the session, with the account's Preference in it, in a cookie. This call is what hands it out.
  expect((await ownerPage.request.get("/api/auth/get-session")).ok()).toBe(true);
  expect(await served(ownerPage, "/")).toEqual({ theme: undefined, reduced: false });

  await saveToAccount(ownerPage, { theme: "dark", reduceMotion: true });

  expect(await served(ownerPage, "/")).toEqual({ theme: "dark", reduced: true });
});

test.describe("the Complete celebration", () => {
  // On the Workspace the celebration is the engine's Complete burst (C02, #425), seen by its rain in the particle
  // layer. On the Overlay a load of a Complete Winnie shows the resting Complete (#450, 18f) with no particles, and its
  // sustained loops (C04) are what motion there is: the banner's wobble is one. The Overlay follows the device's
  // setting only, never the Preference (spec #432, #447).

  /**
   * Wins the Winnie's only Challenge on the Workspace, which makes it Complete in front of the Owner.
   * @param ownerPage the Owner's page
   * @returns the Winnie, and the rain the Workspace dropped since before the Won
   */
  async function completeOnWorkspace(ownerPage: Page) {
    const winnie = await seedWinnie(ownerPage.request, {
      name: "Celebration test Winnie",
      challenges: [
        { game: "Speedrun" },
      ],
    });
    await visit(ownerPage, "/");
    const rain = await countRain(ownerPage);
    // The Complete area shows at once (#521); the Overlay shows the Winnie Complete once the server took the Won.
    const won = answered(ownerPage, "win");
    await ownerPage.getByRole("switch", { name: "Mark Won, Speedrun" }).click();
    await expect(ownerPage.getByRole("region", { name: "Winnie Complete" })).toBeVisible();
    await won;
    return { winnie, rain };
  }

  /**
   * Opens the Overlay of a Complete Winnie.
   * @param page the browser that opens it
   * @param winnie the seeded Winnie
   * @returns reads how many animations the Complete banner's wobble runs
   */
  async function openOverlay(page: Page, winnie: SeededWinnie) {
    await visit(page, overlayPath(winnie));
    const wobble = page.locator("[data-complete-banner] > div");
    await expect(wobble).toBeVisible();
    return () => wobble.evaluate(el => el.getAnimations().length);
  }

  /** Longer than the Workspace's wait for the row's travel and than the Overlay's loops take to start. */
  const QUIET_MS = 3000;

  // Playwright's default device asks for nothing; `ownerPage` has its own context, so the device is set on the page.
  test.describe("on a device that does not ask for reduced motion", () => {
    test("plays on the Workspace and on the Overlay with Reduce motion off", async ({ ownerPage }) => {
      const { winnie, rain } = await completeOnWorkspace(ownerPage);
      await expect.poll(rain).toBeGreaterThan(0);

      const loops = await openOverlay(ownerPage, winnie);
      await expect.poll(loops).toBeGreaterThan(0);
    });

    test("plays on the Overlay and not on the Workspace with Reduce motion on in the Preference", async ({ ownerPage }) => {
      await saveToAccount(ownerPage, { reduceMotion: true });

      const { winnie, rain } = await completeOnWorkspace(ownerPage);
      await ownerPage.waitForTimeout(QUIET_MS);
      expect(await rain()).toBe(0);

      const loops = await openOverlay(ownerPage, winnie);
      await expect.poll(loops).toBeGreaterThan(0);
    });

    test("plays on the Overlay of a signed-out browser whose cookie says Reduce motion", async ({ page, context, ownerPage, baseURL }) => {
      const { winnie } = await completeOnWorkspace(ownerPage);
      await context.addCookies([
        { name: MOTION_COOKIE, value: "true", url: baseURL! },
      ]);

      const loops = await openOverlay(page, winnie);
      await expect.poll(loops).toBeGreaterThan(0);
    });
  });

  test.describe("on a device that asks for reduced motion", () => {
    test("does not play, though the Preference's Reduce motion is off", async ({ ownerPage }) => {
      await ownerPage.emulateMedia({ reducedMotion: "reduce" });
      const { winnie, rain } = await completeOnWorkspace(ownerPage);
      await ownerPage.waitForTimeout(QUIET_MS);
      expect(await rain()).toBe(0);

      const loops = await openOverlay(ownerPage, winnie);
      await ownerPage.waitForTimeout(QUIET_MS);
      expect(await loops()).toBe(0);
    });
  });
});
