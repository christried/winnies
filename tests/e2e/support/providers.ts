import type { Page } from "@playwright/test";
import type { SignInProvider } from "../../../shared/utils/sign-in-provider";

// The sign-in providers as the e2e tests meet them (#574): real Discord and Twitch cannot run here, so the browser's
// trip to a provider's authorise address is answered in its place. Everything before and after it is the real server.

/** Every address of a provider's sign-in. */
export const PROVIDER_ADDRESSES: Record<SignInProvider, string> = {
  discord: "https://discord.com/**",
  twitch: "https://id.twitch.tv/**",
};

/** The request that starts a sign-in, to the app's own server. */
export const SIGN_IN_START = "**/api/auth/sign-in/social";

/**
 * Answers every request to a provider with 204 No Content, so the browser stays on the page in its redirecting state.
 * Not left unanswered: Playwright waits for a navigation under way to finish before it looks at the page, so an
 * assertion that comes after the browser asked the provider would wait for an answer that never comes.
 *
 * @param page the signed-out page
 * @param provider the provider the browser leaves for
 * @returns the addresses the browser asked of the provider so far
 */
export async function holdProvider(page: Page, provider: SignInProvider) {
  const visits: URL[] = [];
  await page.route(PROVIDER_ADDRESSES[provider], async (route) => {
    visits.push(new URL(route.request().url()));
    await route.fulfill({ status: 204 });
  });
  return () => visits;
}

/**
 * Answers every request to a provider the way it answers a sign-in that did not end in consent: a redirect to the
 * app's callback with the state the app made and `error`.
 *
 * @param page the signed-out page
 * @param provider the provider the browser leaves for
 * @param error the OAuth error the provider sends, `access_denied` when the visitor presses Cancel
 * @returns the number of times the browser went to the provider so far
 */
export async function providerRefuses(page: Page, provider: SignInProvider, error: string) {
  let visits = 0;
  await page.route(PROVIDER_ADDRESSES[provider], async (route) => {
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
