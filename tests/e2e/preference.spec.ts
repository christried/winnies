import type { Page } from "@playwright/test";
import { MOTION_COOKIE, THEME_COOKIE } from "../../shared/constants";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { openingTag } from "./support/served-html";

// The Preference rule (#391; #326, decisions 1 and 3). Signed in, the account decides theme and Reduce motion and
// the cookies only mirror it; signed out, the cookies decide. Today's Complete celebration, on the Workspace and
// on the Overlay, respects the Preference as well as the device. What a page is rendered with is read from the
// served HTML (`request.get`), which is what a browser gets before any script runs: no flash.

/** What the server rendered on <html> for a path: `data-theme` (undefined for Match system) and whether motion is reduced. */
async function served(page: Page, path: string) {
  const response = await page.request.get(path);
  expect(response.ok()).toBe(true);
  const tag = openingTag(await response.text(), "html");
  return {
    theme: tag.match(/\sdata-theme="([^"]*)"/)?.[1],
    reduced: tag.includes("data-motion=\"reduce\""),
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

async function saveToAccount(page: Page, preference: { theme?: string; reduceMotion?: boolean }) {
  if (preference.theme !== undefined) {
    expect((await page.request.put("/api/user/theme", {
      data: { theme: preference.theme },
    })).ok()).toBe(true);
  }
  if (preference.reduceMotion !== undefined) {
    expect((await page.request.put("/api/user/motion", {
      data: { reduceMotion: preference.reduceMotion },
    })).ok()).toBe(true);
  }
}

test("a choice made signed out holds between visits, is replaced by the account's at sign-in and stays replaced after sign-out", async ({ page, context, owner, ownerPage, baseURL }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: "Preference test Winnie" });
  const sharedView = `/shared/${winnie.shareSlug}`;
  await saveToAccount(ownerPage, { theme: "light", reduceMotion: false });

  // Signed out: the theme chosen with today's control, Reduce motion by its cookie (its switch is a later ticket).
  await context.addCookies([
    { name: MOTION_COOKIE, value: "true", url: baseURL! },
  ]);
  await visit(page, sharedView);
  await page.getByRole("button", { name: "Theme: System. Change theme" }).click();
  await page.getByRole("button", { name: "Theme: Light. Change theme" }).click();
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
  await expect(page.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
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
  // The celebration is canvas confetti. To draw, it takes a canvas's context (the Overlay) or hands the canvas to a
  // worker (the Workspace); nothing else on these pages does either.
  async function countCanvasDraws(page: Page) {
    await page.addInitScript(() => {
      const state = window as unknown as { __canvasDraws: number };
      state.__canvasDraws = 0;
      const canvas = HTMLCanvasElement.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
      for (const method of ["getContext", "transferControlToOffscreen"]) {
        const original = canvas[method]!;
        canvas[method] = function (this: HTMLCanvasElement, ...args: unknown[]) {
          state.__canvasDraws++;
          return Reflect.apply(original, this, args);
        };
      }
    });
  }

  function canvasDraws(page: Page) {
    return page.evaluate(() => (window as unknown as { __canvasDraws: number }).__canvasDraws);
  }

  /** Wins the Winnie's only Challenge on the Workspace, which makes it Complete in front of the Owner. */
  async function completeOnWorkspace(ownerPage: Page) {
    const winnie = await seedWinnie(ownerPage.request, {
      name: "Celebration test Winnie",
      challenges: [
        { game: "Speedrun" },
      ],
    });
    await countCanvasDraws(ownerPage);
    await visit(ownerPage, "/");
    await ownerPage.getByRole("button", { name: "Mark as won" }).click();
    await expect(ownerPage.getByText(/Win-challenge complete/)).toBeVisible();
    return winnie;
  }

  /** Longer than the dynamic import of the confetti and than the Overlay's 1.2 s between two fireworks. */
  const QUIET_MS = 3000;

  // Playwright's default device asks for nothing; `ownerPage` has its own context, so the device is set on the page.
  test.describe("on a device that does not ask for reduced motion", () => {
    test("plays on the Workspace and on the Overlay with Reduce motion off", async ({ ownerPage }) => {
      const winnie = await completeOnWorkspace(ownerPage);
      await expect.poll(() => canvasDraws(ownerPage)).toBeGreaterThan(0);

      await visit(ownerPage, `/shared/${winnie.shareSlug}/overlay`);
      await expect.poll(() => canvasDraws(ownerPage)).toBeGreaterThan(0);
    });

    test("plays on neither with Reduce motion on in the Preference", async ({ ownerPage }) => {
      await saveToAccount(ownerPage, { reduceMotion: true });

      const winnie = await completeOnWorkspace(ownerPage);
      await ownerPage.waitForTimeout(QUIET_MS);
      expect(await canvasDraws(ownerPage)).toBe(0);

      await visit(ownerPage, `/shared/${winnie.shareSlug}/overlay`);
      await expect(ownerPage.getByText("Celebration test Winnie")).toBeVisible();
      await ownerPage.waitForTimeout(QUIET_MS);
      expect(await canvasDraws(ownerPage)).toBe(0);
    });

    test("does not play on the Overlay of a signed-out browser whose cookie says Reduce motion", async ({ page, context, ownerPage, baseURL }) => {
      const winnie = await completeOnWorkspace(ownerPage);
      await context.addCookies([
        { name: MOTION_COOKIE, value: "true", url: baseURL! },
      ]);
      await countCanvasDraws(page);

      await visit(page, `/shared/${winnie.shareSlug}/overlay`);
      await expect(page.getByText("Celebration test Winnie")).toBeVisible();
      await page.waitForTimeout(QUIET_MS);
      expect(await canvasDraws(page)).toBe(0);
    });
  });

  test.describe("on a device that asks for reduced motion", () => {
    test("does not play, though the Preference's Reduce motion is off", async ({ ownerPage }) => {
      await ownerPage.emulateMedia({ reducedMotion: "reduce" });
      const winnie = await completeOnWorkspace(ownerPage);
      await ownerPage.waitForTimeout(QUIET_MS);
      expect(await canvasDraws(ownerPage)).toBe(0);

      await visit(ownerPage, `/shared/${winnie.shareSlug}/overlay`);
      await expect(ownerPage.getByText("Celebration test Winnie")).toBeVisible();
      await ownerPage.waitForTimeout(QUIET_MS);
      expect(await canvasDraws(ownerPage)).toBe(0);
    });
  });
});
