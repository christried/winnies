import { DEFAULT_RETURN_PATH, returnPath } from "#shared/utils/return-path";

/** The OAuth error Discord sends when the visitor presses Cancel on its consent page: a choice, not a failure. */
export const SIGN_IN_CANCELLED = "access_denied";

/** The sticky toast of a sign-in that failed (#185, #326 decision 14). */
export const SIGN_IN_FAILED_MESSAGE = "Couldn’t sign you in with Discord.";

/**
 * Starts the Discord sign-in and says nothing itself: the browser leaves for Discord and comes back signed in to the
 * return path. A sign-in that failed or was cancelled comes back to `/` with `?error=<code>` wherever it started.
 *
 * The return path goes through the sign-in's one guard (`returnPath`): anything but a root-relative path of this app
 * becomes `/`, whoever the caller got it from.
 *
 * @param returnTo the path to come back to, signed in
 * @returns whether the browser is on its way to Discord; false when the server refused the start, as Better Auth does
 * with a fourth one in ten seconds from one address
 */
export async function startDiscordSignIn(returnTo: string = DEFAULT_RETURN_PATH): Promise<boolean> {
  const { error } = await authClient.signIn.social({
    provider: "discord",
    callbackURL: returnPath(returnTo),
  });
  return !error;
}

/**
 * Starts the Discord sign-in that comes back to `/`: every Sign in with Discord of the app but the one in the Shared
 * View's prompt (`startDiscordSignIn`, #492). A start the server refuses leaves the browser where it is and shows the
 * failed sign-in's toast.
 *
 * @returns whether the browser is on its way to Discord
 */
export async function signInWithDiscord(): Promise<boolean> {
  if (await startDiscordSignIn())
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
