/**
 * A page's Sign in with Discord: the one busy state every Sign in button of the page reads, and the start. The nav of
 * the Workspace, the Changelog and the error page and the Landing's three buttons call it, each once for its page.
 *
 * @returns `signingIn`, true from the press until the browser has left for Discord, and `signIn`, which starts the
 * sign-in and gives the button back when it could not start (the failed sign-in's toast then shows, `signInWithDiscord`)
 */
export function useSignIn() {
  const signingIn = ref(false);

  /** Leaves for Discord's sign-in, or gives the button back when the sign-in could not start. */
  async function signIn() {
    signingIn.value = true;
    if (!await signInWithDiscord())
      signingIn.value = false;
  }

  return { signingIn, signIn };
}
