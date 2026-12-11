import type { SignInProvider } from "#shared/utils/sign-in-provider";
import { RETURN_TO_QUERY, returnPath } from "#shared/utils/return-path";

/**
 * A page's sign-in: the one busy state every sign-in button of the page reads, and the start. The nav of the Workspace,
 * the Changelog and the error page and the Landing call it, each once for its page.
 *
 * @returns `signingInWith`, the provider the browser is leaving for, from the press until it has left, which every
 * sign-in of the page reads, the nav's Sign in menu too; and `signIn`, which starts the sign-in with a provider and
 * gives the buttons back when it could not start (the failed sign-in's toast
 * then shows, `signInWith`). A press while one sign-in is on its way starts no second one. It returns to the page the
 * address's `returnTo` names, as the Landing's does for a visitor a signed-in page sent there (`signInFirst`), else to `/`.
 */
export function useSignIn() {
  const signingInWith = ref<SignInProvider>();
  const route = useRoute();

  /**
   * Leaves for the provider's sign-in, or gives the buttons back when the sign-in could not start.
   * @param provider Discord or Twitch
   */
  async function signIn(provider: SignInProvider) {
    if (signingInWith.value)
      return;
    signingInWith.value = provider;
    if (!await signInWith(provider, returnPath(route.query[RETURN_TO_QUERY])))
      signingInWith.value = undefined;
  }

  return { signingInWith, signIn };
}
