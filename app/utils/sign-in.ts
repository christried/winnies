/** The OAuth error Discord sends when the visitor presses Cancel on its consent page: a choice, not a failure. */
export const SIGN_IN_CANCELLED = "access_denied";

/** The sticky toast of a sign-in that failed (#185, #326 decision 14). */
export const SIGN_IN_FAILED_MESSAGE = "Couldn’t sign you in with Discord.";

/**
 * Starts the Discord sign-in: the browser leaves for Discord and comes back to `/`, signed in or with `?error=<code>`.
 */
export async function signInWithDiscord() {
  await authClient.signIn.social({ provider: "discord", callbackURL: "/" });
}

/**
 * Signs the Owner out and loads `/` again as a visitor's page.
 */
export async function signOutToLanding() {
  await authClient.signOut();
  await reloadNuxtApp({ path: "/" });
}
