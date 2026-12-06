import type { SignInProvider } from "#shared/utils/sign-in-provider";

/**
 * A page's sign-in: the one busy state every sign-in button of the page reads, and the start. The nav of the Workspace,
 * the Changelog and the error page and the Landing call it, each once for its page.
 *
 * @returns `signingInWith`, the provider the browser is leaving for, from the press until it has left; `signingIn`,
 * whether that is Discord, for a nav that has Sign in with Discord alone; and `signIn`, which starts the sign-in with
 * a provider (Discord unless given) and gives the buttons back when it could not start (the failed sign-in's toast
 * then shows, `signInWith`). A press while one sign-in is on its way starts no second one.
 */
export function useSignIn() {
  const signingInWith = ref<SignInProvider>();
  const signingIn = computed(() => signingInWith.value === "discord");

  /**
   * Leaves for the provider's sign-in, or gives the buttons back when the sign-in could not start.
   * @param provider Discord or Twitch
   */
  async function signIn(provider: SignInProvider = "discord") {
    if (signingInWith.value)
      return;
    signingInWith.value = provider;
    if (!await signInWith(provider))
      signingInWith.value = undefined;
  }

  return { signingInWith, signingIn, signIn };
}
