import type { Page } from "@playwright/test";
import { waitForHydration } from "@nuxt/test-utils/e2e";
import { expect, test, visit } from "./fixtures";

// A failed or cancelled Discord sign-in lands back on `/`, never on the auth library's error page (#403, #170, #185).
// Real Discord cannot run here, so the browser's trip to Discord's consent page is answered in its place: it sends the
// browser back to the app's own OAuth callback with the state the app made and the error Discord would send. The rest,
// the state check and the redirect to `/`, is the real server.

const DISCORD = "https://discord.com/**";
const FAILED = "Couldn’t sign you in with Discord.";

/**
 * Answers every request to Discord the way Discord answers a sign-in that did not end in consent: a redirect to the
 * app's callback with `error`.
 *
 * @param page the signed-out page
 * @param error the OAuth error Discord sends, `access_denied` when the visitor presses Cancel
 * @returns the number of times the browser went to Discord so far
 */
async function discordAnswers(page: Page, error: string) {
  let visits = 0;
  await page.route(DISCORD, async (route) => {
    visits++;
    const authorize = new URL(route.request().url());
    const callback = new URL(authorize.searchParams.get("redirect_uri")!);
    callback.searchParams.set("error", error);
    callback.searchParams.set("state", authorize.searchParams.get("state")!);
    await route.fulfill({
      status: 302,
      headers: { location: callback.href },
    });
  });
  return () => visits;
}

/**
 * Presses Sign in with Discord in the Landing's nav and waits until the browser is back on `/` and hydrated.
 * @param page the signed-out page
 */
async function signInAndReturn(page: Page) {
  await page.getByRole("banner").getByRole("button", { name: "Sign in with Discord" }).click();
  await page.waitForURL(url => url.pathname === "/" && url.searchParams.has("error"));
  await waitForHydration(page, "/", "hydration");
}

test("a sign-in cancelled on Discord lands on / with no toast", async ({ page }) => {
  await discordAnswers(page, "access_denied");
  await visit(page, "/");

  await signInAndReturn(page);

  await expect(page.getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a failed sign-in lands on / with a sticky toast whose Try again starts the sign-in again", async ({ page }) => {
  const visits = await discordAnswers(page, "server_error");
  // The toast comes after hydration: the server rendered no toast, so one in the first client render would be a mismatch.
  const hydrationComplaints: string[] = [];
  page.on("console", (message) => {
    if (/hydration/i.test(message.text()))
      hydrationComplaints.push(message.text());
  });
  await visit(page, "/");

  await signInAndReturn(page);

  const toast = page.getByRole("alert").filter({ hasText: FAILED });
  await expect(toast).toBeVisible();
  // The address no longer carries the error, so a reload does not bring the toast back.
  await expect.poll(() => new URL(page.url()).search).toBe("");

  expect(hydrationComplaints).toEqual([]);

  await toast.getByRole("button", { name: "Try again" }).click();
  await expect.poll(visits).toBe(2);
});

test("a sign-in the server refuses to start gives the button back and shows the toast", async ({ page }) => {
  const visits = await discordAnswers(page, "server_error");
  await visit(page, "/");
  // Better Auth starts three sign-ins in ten seconds from one address and refuses the next one with 429.
  for (let started = 0; started < 3; started++) {
    expect((await page.request.post("/api/auth/sign-in/social", {
      data: { provider: "discord", callbackURL: "/" },
      headers: { origin: new URL(page.url()).origin },
    })).ok()).toBe(true);
  }

  await page.getByRole("banner").getByRole("button", { name: "Sign in with Discord" }).click();

  await expect(page.getByRole("alert").filter({ hasText: FAILED })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
  expect(visits()).toBe(0);
});

test("a sign-in that fails inside the app's callback lands on / with the toast too", async ({ page }) => {
  // No state: Better Auth refuses the callback itself (state_not_found), as it would for an expired or tampered flow.
  await page.goto("/api/auth/callback/discord?error=server_error");
  await page.waitForURL(url => url.pathname === "/");
  await waitForHydration(page, "/", "hydration");

  await expect(page.getByRole("alert").filter({ hasText: FAILED })).toBeVisible();
});
