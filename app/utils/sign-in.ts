import type { SignInProvider } from "#shared/utils/sign-in-provider";
import { DEFAULT_RETURN_PATH, returnPath } from "#shared/utils/return-path";
import { DEFAULT_SIGN_IN_PROVIDER, signInProvider } from "#shared/utils/sign-in-provider";
import { SIGN_IN_WORDS } from "./sign-in-words";

/** The OAuth error a provider sends when the visitor presses Cancel on its consent page: a choice, not a failure. */
export const SIGN_IN_CANCELLED = "access_denied";

/**
 * Where the tab keeps the provider of the sign-in it last started (#574). A failed sign-in comes back with an error
 * and nothing that names its provider, and its toast has to name it and start the same one again.
 */
const LAST_PROVIDER_KEY = "winnies:sign-in-provider";

/**
 * The provider of the sign-in this tab last started.
 * @returns the provider, or the default one when the tab started none or keeps nothing
 */
export function lastSignInProvider(): SignInProvider {
  try {
    return signInProvider(sessionStorage.getItem(LAST_PROVIDER_KEY)) ?? DEFAULT_SIGN_IN_PROVIDER;
  }
  catch {
    return DEFAULT_SIGN_IN_PROVIDER;
  }
}

function rememberSignInProvider(provider: SignInProvider) {
  try {
    sessionStorage.setItem(LAST_PROVIDER_KEY, provider);
  }
  catch {
    // A browser that keeps nothing: the toast of a failed sign-in then speaks of the default provider.
  }
}

/**
 * Starts the sign-in with a provider and says nothing itself: the browser leaves for the provider and comes back
 * signed in to the return path. A sign-in that failed or was cancelled comes back to `/` with `?error=<code>` wherever
 * it started and whichever provider it was.
 *
 * The return path goes through the sign-in's one guard (`returnPath`): anything but a root-relative path of this app
 * becomes `/`, whoever the caller got it from.
 *
 * @param provider Discord or Twitch
 * @param returnTo the path to come back to, signed in
 * @returns whether the browser is on its way to the provider; false when the server refused the start, as Better Auth
 * does with a fourth one in ten seconds from one address
 */
export async function startSignIn(provider: SignInProvider, returnTo: string = DEFAULT_RETURN_PATH): Promise<boolean> {
  rememberSignInProvider(provider);
  const { error } = await authClient.signIn.social({
    provider,
    callbackURL: returnPath(returnTo),
  });
  return !error;
}

/**
 * Starts the sign-in of a page's sign-in buttons (`useSignIn`): every sign-in of the app but the one in the Shared
 * View's prompt (`startSignIn`, #492). A start the server refuses leaves the browser where it is and shows the failed
 * sign-in's toast.
 *
 * @param provider Discord or Twitch
 * @param returnTo the path to come back to, signed in: `/` but where the Landing was told another (`signInFirst`)
 * @returns whether the browser is on its way to the provider
 */
export async function signInWith(provider: SignInProvider, returnTo: string = DEFAULT_RETURN_PATH): Promise<boolean> {
  if (await startSignIn(provider, returnTo))
    return true;
  showSignInFailed(provider, returnTo);
  return false;
}

/**
 * The sticky toast of a sign-in that failed (#185, #326 decision 14), whose Try again starts the same sign-in again.
 *
 * @param provider the provider the sign-in was with: the one this tab last left for, unless the caller knows it
 * @param returnTo the path its Try again comes back to, signed in
 */
export function showSignInFailed(provider: SignInProvider = lastSignInProvider(), returnTo: string = DEFAULT_RETURN_PATH) {
  const t = useTranslate();
  useToast().error(t(SIGN_IN_WORDS[provider].failed), {
    label: t("common.tryAgain"),
    run: () => signInWith(provider, returnTo),
  });
}

/**
 * Signs the Owner out and loads `/` again as a visitor's page.
 */
export async function signOutToLanding() {
  await authClient.signOut();
  await reloadNuxtApp({ path: "/" });
}
