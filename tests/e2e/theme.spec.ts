import type { Page } from "@playwright/test";
import { THEME_COOKIE } from "../../shared/constants";
import { seedWinnie } from "../support/owner-api";
import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { openingTag, servedHtml, servedThemeOf } from "./support/served-html";
import { checkedTheme, openSettingsPopover, pickTheme, settingsButton } from "./support/settings-popover";

// How the one theme preference reaches the page (#260, spec #257 § 4): `<html data-theme="light|dark">` is
// rendered by the server for Light and Dark, an inline <head> script resolves System before the first
// paint, and the Overlay is light only. Signed in, the account decides and a cookie never outranks it (#391). Served HTML is read raw (`request.get`), which is what a browser
// gets before any script runs.

/**
 * Every tag after <html> that carries a `data-theme`, and so sets a theme of its own for what it holds. Two shapes are
 * allowed, as the token file keys light and dark on `[data-theme]` on any element:
 * - the Landing's example run shows the Overlay in a `<DialectPart dialect="broadcast" theme="light">` (#462), since the
 *   Overlay is light only (#171) whatever the page's theme;
 * - the Overlay's card takes its theme from its own Background (#692, spec #477): light for the light card, dark for the
 *   dark card and transparent, so the Owner's Preference never reaches it.
 *
 * @param html the served HTML
 * @returns the opening tags, none when the page's theme is on <html> alone
 */
function strayThemes(html: string) {
  const root = openingTag(html, "html");
  return [
    ...html.slice(html.indexOf(root) + root.length).matchAll(/<[a-z][^>]*\sdata-theme="[^"]*"[^>]*>/gi),
  ]
    .map(([tag]) => tag)
    .filter(tag => !(/\sdata-dialect="broadcast"/.test(tag) && /\sdata-theme="light"/.test(tag)))
    .filter(tag => !isOverlayCardTheme(tag));
}

/**
 * Whether a tag is the Overlay's card with the theme its Background gives it.
 *
 * @param tag an opening tag
 * @returns true for `data-overlay-card` with `data-ov-background="light"` and `data-theme="light"`, or a dark or
 * transparent Background and `data-theme="dark"`
 */
function isOverlayCardTheme(tag: string) {
  const background = /\sdata-ov-background="([^"]*)"/.exec(tag)?.[1];
  const theme = /\sdata-theme="([^"]*)"/.exec(tag)?.[1];
  return /\sdata-overlay-card[\s>=]/.test(tag)
    && (background === "light"
      ? theme === "light"
      : (background === "dark" || background === "transparent") && theme === "dark");
}

/** The `data-theme` on the opening <html> tag of a served page, or undefined when the server left it off. */
async function servedTheme(page: Page, path: string) {
  const html = await servedHtml(page, path);
  // Only <html> carries the page's theme.
  expect(strayThemes(html)).toEqual([]);
  return servedThemeOf(html);
}

/** Whether the app's own scripts ran: Nuxt's client entry puts `useNuxtApp` on the window (what `visit` waits on). */
function isAppRunning(page: Page) {
  return page.evaluate(() => typeof (window as unknown as { useNuxtApp?: unknown }).useNuxtApp === "function");
}

/** Resolves once the page has had time to run a media-query change handler and re-render its head. */
async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 100))),
  ));
}

for (const theme of ["light", "dark"]) {
  test(`a ${theme} cookie is rendered by the server on <html> and nowhere else`, async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: THEME_COOKIE, value: theme, url: baseURL! },
    ]);

    expect(await servedTheme(page, "/")).toBe(theme);
  });
}

test("an Owner whose account says dark gets dark in a fresh browser", async ({ browser, ownerPage, owner }) => {
  const saved = await ownerPage.request.put("/api/user/theme", {
    data: { theme: "dark" },
  });
  expect(saved.ok()).toBe(true);

  // A new context: the session cookies only, no theme cookie.
  const fresh = await browser.newContext();
  await fresh.addCookies(owner.cookies);
  const page = await fresh.newPage();

  expect(await servedTheme(page, "/")).toBe("dark");
  await fresh.close();
});

test.describe("a cookie outside the three values", () => {
  test("falls back to the account's value", async ({ browser, ownerPage, owner, baseURL }) => {
    await ownerPage.request.put("/api/user/theme", {
      data: { theme: "dark" },
    });
    const fresh = await browser.newContext();
    await fresh.addCookies([
      ...owner.cookies,
      { name: THEME_COOKIE, value: "purple", url: baseURL! },
    ]);
    const page = await fresh.newPage();

    expect(await servedTheme(page, "/")).toBe("dark");
    await fresh.close();
  });

  test("falls back to System when signed out: no attribute is served", async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: THEME_COOKIE, value: "purple", url: baseURL! },
    ]);

    expect(await servedTheme(page, "/")).toBeUndefined();
  });
});

test("a system cookie does not outrank the account: the Owner gets the account's dark", async ({ browser, ownerPage, owner, baseURL }) => {
  await ownerPage.request.put("/api/user/theme", {
    data: { theme: "dark" },
  });
  const fresh = await browser.newContext();
  await fresh.addCookies([
    ...owner.cookies,
    { name: THEME_COOKIE, value: "system", url: baseURL! },
  ]);
  const page = await fresh.newPage();

  expect(await servedTheme(page, "/")).toBe("dark");
  await fresh.close();
});

test("a dark cookie does not outrank the account: an Owner on System gets no attribute", async ({ browser, owner, baseURL }) => {
  const fresh = await browser.newContext();
  await fresh.addCookies([
    ...owner.cookies,
    { name: THEME_COOKIE, value: "dark", url: baseURL! },
  ]);
  const page = await fresh.newPage();

  expect(await servedTheme(page, "/")).toBeUndefined();
  await fresh.close();
});

test.describe("System before the first paint", () => {
  for (const scheme of ["dark", "light"] as const) {
    test.describe(`in a browser preferring ${scheme}`, () => {
      test.use({ colorScheme: scheme });

      test("the inline script alone resolves the document, with the app's own scripts blocked", async ({ page }) => {
        await page.route("**/_nuxt/**", route => route.abort());

        // Not `visit`: it waits for hydration, which never comes here.
        await page.goto("/", { waitUntil: "domcontentloaded" });

        await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
        // Nothing but the served markup and that script ran: the server left the attribute off, and the app never started.
        expect(await servedTheme(page, "/")).toBeUndefined();
        expect(await isAppRunning(page)).toBe(false);
      });
    });
  }
});

test.describe("System follows the OS", () => {
  test.use({ colorScheme: "dark" });

  test("flips the attribute live, without a navigation", async ({ page }) => {
    await visit(page, "/");
    // The marker the blocked-scripts test above relies on being absent.
    expect(await isAppRunning(page)).toBe(true);
    let navigations = 0;
    page.on("framenavigated", () => navigations++);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(navigations).toBe(0);
  });
});

test.describe("the Overlay is light only", () => {
  const NAME = "Theme test Winnie";

  test("with a dark cookie, the served page and the hydrated document say light", async ({ page, context, ownerPage, baseURL }) => {
    const winnie = await seedWinnie(ownerPage.request, { name: NAME });
    const path = overlayPath(winnie);
    await context.addCookies([
      { name: THEME_COOKIE, value: "dark", url: baseURL! },
    ]);

    expect(await servedTheme(page, path)).toBe("light");
    await visit(page, path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("with the Owner's account on dark, it says light", async ({ ownerPage }) => {
    await ownerPage.request.put("/api/user/theme", {
      data: { theme: "dark" },
    });
    const winnie = await seedWinnie(ownerPage.request, { name: NAME });
    const path = overlayPath(winnie);

    expect(await servedTheme(ownerPage, path)).toBe("light");
    await visit(ownerPage, path);
    await expect(ownerPage.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test.describe("under an OS preferring dark, with System", () => {
    test.use({ colorScheme: "dark" });

    test("it stays light after hydration and after the OS scheme flips both ways", async ({ page, ownerPage }) => {
      const winnie = await seedWinnie(ownerPage.request, { name: NAME });
      await visit(page, overlayPath(winnie));
      const html = page.locator("html");
      await expect(html).toHaveAttribute("data-theme", "light");

      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await settle(page);
        await expect(html).toHaveAttribute("data-theme", "light");
      }
    });
  });
});

test.describe("after hydration the attribute is never removed", () => {
  test.use({ colorScheme: "light" });

  test("picking all three themes in the popover leaves a value on <html> at every moment", async ({ page, ownerPage }) => {
    const winnie = await seedWinnie(ownerPage.request, { name: "Theme test Winnie" });
    // Records every mutation of data-theme that left the attribute absent, from before any script runs.
    await page.addInitScript(() => {
      (window as unknown as { __themeRemovals: string[] }).__themeRemovals = [];
      new MutationObserver((records) => {
        for (const record of records) {
          if (!(record.target as Element).hasAttribute("data-theme"))
            (window as unknown as { __themeRemovals: string[] }).__themeRemovals.push(record.oldValue ?? "");
        }
      }).observe(document, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-theme"],
        attributeOldValue: true,
      });
    });
    await visit(page, sharePath(winnie));
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");

    // system -> light -> dark -> system (which resolves to the OS: light), the popover open throughout.
    await pickTheme(page, "Light");
    await expect(html).toHaveAttribute("data-theme", "light");
    await pickTheme(page, "Dark");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await pickTheme(page, "System");
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(checkedTheme(page)).toHaveText("System");

    const removals = await page.evaluate(() => (window as unknown as { __themeRemovals: string[] }).__themeRemovals);
    expect(removals).toEqual([]);
  });
});

test.describe("the theme popover in the Workspace", () => {
  test.use({ colorScheme: "light" });

  test("a pick plays the reveal, swaps the page, keeps the popover open and is saved as the Preference", async ({ ownerPage }) => {
    await seedWinnie(ownerPage.request, { name: "Theme popover Winnie" });
    await visit(ownerPage, "/");
    const html = ownerPage.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");

    const popover = await openSettingsPopover(ownerPage);
    const saved = ownerPage.waitForResponse(response => response.url().endsWith("/api/user/theme") && response.ok());
    await popover.getByRole("radio", { name: "Dark" }).click();
    // The reveal marks the page while its circle grows, and draws nothing over it (#506).
    await expect(html).toHaveAttribute("data-theme-reveal", "spread");
    await expect(ownerPage.locator("[data-particle-layer] > div")).toHaveCount(0);
    await expect(html).toHaveAttribute("data-theme", "dark");
    await saved;
    await expect(html).not.toHaveAttribute("data-theme-reveal");
    await expect(popover).toBeVisible();
    await expect(checkedTheme(ownerPage)).toHaveText("Dark");

    // Saved to the account: a fresh page load renders it.
    await visit(ownerPage, "/");
    await expect(html).toHaveAttribute("data-theme", "dark");
  });

  test("a reveal cancelled mid-way leaves the page in the chosen theme", async ({ ownerPage }) => {
    await seedWinnie(ownerPage.request, { name: "Theme popover Winnie" });
    await visit(ownerPage, "/");
    const html = ownerPage.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");

    await pickTheme(ownerPage, "Dark");
    await expect(html).toHaveAttribute("data-theme-reveal", "spread");
    // The device asking for reduced motion mid-reveal quiets the surface, which cancels the reveal's circle.
    await ownerPage.emulateMedia({ reducedMotion: "reduce" });
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(checkedTheme(ownerPage)).toHaveText("Dark");
    await expect(html).not.toHaveAttribute("data-theme-reveal");
  });

  test("Reduce motion is saved as the Preference and takes effect at once", async ({ ownerPage }) => {
    await seedWinnie(ownerPage.request, { name: "Theme popover Winnie" });
    await visit(ownerPage, "/");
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

    await visit(ownerPage, "/");
    await expect(html).toHaveAttribute("data-motion", "reduce");
  });

  test("with the device asking for reduced motion, the switch is on, locked and says why", async ({ ownerPage }) => {
    await ownerPage.emulateMedia({ reducedMotion: "reduce" });
    await seedWinnie(ownerPage.request, { name: "Theme popover Winnie" });
    await visit(ownerPage, "/");

    const popover = await openSettingsPopover(ownerPage);
    const motion = popover.getByRole("switch", { name: "Reduce motion" });
    await expect(motion).toHaveAttribute("aria-checked", "true");
    await expect(motion).toBeDisabled();
    await expect(popover.getByText("Your device asks for reduced motion.")).toBeVisible();
  });

  test("Esc closes the popover with the focus back on the button", async ({ page }) => {
    await visit(page, "/");
    // A signed-out visitor gets the same button.
    await openSettingsPopover(page);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("group", { name: "Settings" })).toBeHidden();
    await expect(settingsButton(page)).toBeFocused();
  });
});
