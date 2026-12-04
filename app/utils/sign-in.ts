/** The OAuth error Discord sends when the visitor presses Cancel on its consent page: a choice, not a failure. */
export const SIGN_IN_CANCELLED = "access_denied";

/** The sticky toast of a sign-in that failed (#185, #326 decision 14). */
export const SIGN_IN_FAILED_MESSAGE = "Couldn’t sign you in with Discord.";

/**
 * Starts the Discord sign-in: the browser leaves for Discord and comes back to `/`, signed in or with `?error=<code>`.
 * A start the server refuses, as Better Auth does with a fourth one in ten seconds from one address, leaves the browser
 * where it is and shows the failed sign-in's toast.
 *
 * @returns whether the browser is on its way to Discord
 */
export async function signInWithDiscord(): Promise<boolean> {
  const { error } = await authClient.signIn.social({ provider: "discord", callbackURL: "/" });
  if (!error)
    return true;
  showSignInFailed();
  return false;
}

/**
 * The sticky toast of a sign-in that failed, whose Try again starts the sign-in again.
 */
export function showSignInFailed() {
  useToast().error(SIGN_IN_FAILED_MESSAGE, {
    label: "Try again",
    run: signInWithDiscord,
  });
}

/**
 * Signs the Owner out and loads `/` again as a visitor's page.
 */
export async function signOutToLanding() {
  await authClient.signOut();
  await reloadNuxtApp({ path: "/" });
}
