import type { Page } from "@playwright/test";
import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import { waitForHydration } from "@nuxt/test-utils/e2e";
import { DEFAULT_SIGN_IN_PROVIDER } from "../../shared/utils/sign-in-provider";
import { expect, test, visit } from "./fixtures";
import { providerRefuses } from "./support/providers";

// A failed or cancelled sign-in, with Discord or with Twitch (#574), lands back on `/`, never on the auth library's
// error page (#403, #170, #185). The real providers cannot run here, so the browser's trip to a provider's consent page
// is answered in its place (`providerRefuses`): it sends the browser back to the app's own OAuth callback with the state
// the app made and the error the provider would send. The rest, the state check and the redirect to `/`, is the real server.

const FAILED = "Couldn’t sign you in with Discord.";
const FAILED_TWITCH = "Couldn’t sign you in with Twitch.";

/**
 * Presses a sign-in button, Discord's in the Landing's nav or Twitch's in the hero, and waits until the browser is
 * back on `/` and hydrated.
 * @param page the signed-out page
 * @param provider the provider to sign in with
 */
async function signInAndReturn(page: Page, provider: SignInProvider = DEFAULT_SIGN_IN_PROVIDER) {
  if (provider === "discord")
    await page.getByRole("banner").getByRole("button", { name: "Sign in with Discord" }).click();
  else
    await page.getByRole("main").getByRole("region", { name: "winnies" }).getByRole("button", { name: "Sign in with Twitch" }).click();
  await page.waitForURL(url => url.pathname === "/" && url.searchParams.has("error"));
  await waitForHydration(page, "/", "hydration");
}

test("a sign-in cancelled on Discord lands on / with no toast", async ({ page }) => {
  await providerRefuses(page, "discord", "access_denied");
  await visit(page, "/");

  await signInAndReturn(page);

  await expect(page.getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a failed sign-in lands on / with a sticky toast whose Try again starts the sign-in again", async ({ page }) => {
  const visits = await providerRefuses(page, "discord", "server_error");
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

test("a sign-in cancelled on Twitch lands on / with no toast", async ({ page }) => {
  await providerRefuses(page, "twitch", "access_denied");
  await visit(page, "/");

  await signInAndReturn(page, "twitch");

  await expect(page.getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a sign-in that fails on Twitch lands on / with a sticky toast naming Twitch, whose Try again goes to Twitch again", async ({ page }) => {
  const visits = await providerRefuses(page, "twitch", "server_error");
  const discord = await providerRefuses(page, "discord", "server_error");
  await visit(page, "/");

  await signInAndReturn(page, "twitch");

  const toast = page.getByRole("alert").filter({ hasText: FAILED_TWITCH });
  await expect(toast).toBeVisible();
  await expect.poll(() => new URL(page.url()).search).toBe("");

  await toast.getByRole("button", { name: "Try again" }).click();
  await expect.poll(visits).toBe(2);
  expect(discord()).toBe(0);
});

test("a sign-in the server refuses to start gives the button back and shows the toast", async ({ page }) => {
  const visits = await providerRefuses(page, "discord", "server_error");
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

test("a Twitch sign-in the server refuses to start gives both buttons back and shows the toast", async ({ page }) => {
  const visits = await providerRefuses(page, "twitch", "server_error");
  await visit(page, "/");
  await page.route("**/api/auth/sign-in/social", route => route.fulfill({
    status: 429,
    json: { message: "Too many requests. Please try again later." },
  }), { times: 1 });
  const hero = page.getByRole("main").getByRole("region", { name: "winnies" });

  await hero.getByRole("button", { name: "Sign in with Twitch" }).click();

  await expect(page.getByRole("alert").filter({ hasText: FAILED_TWITCH })).toBeVisible();
  await expect(hero.getByRole("button", { name: "Sign in with Twitch" })).toBeEnabled();
  await expect(hero.getByRole("button", { name: "Sign in with Discord" })).toBeEnabled();
  expect(visits()).toBe(0);
});

test("a sign-in that fails inside the app's callback lands on / with the toast too", async ({ page }) => {
  // No state: Better Auth refuses the callback itself (state_not_found), as it would for an expired or tampered flow.
  await page.goto("/api/auth/callback/discord?error=server_error");
  await page.waitForURL(url => url.pathname === "/");
  await waitForHydration(page, "/", "hydration");

  await expect(page.getByRole("alert").filter({ hasText: FAILED })).toBeVisible();
});
