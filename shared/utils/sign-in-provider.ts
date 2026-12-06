// The providers someone can sign in with (#574, spec #565), in the order a pair of buttons draws them. A pure module,
// so the server's options, the client's buttons and the tests read one list.

/** Discord first: it was there first, and the hand-off's frame 15c draws it first. */
export const SIGN_IN_PROVIDERS = ["discord", "twitch"] as const;

/** A provider someone can sign in with. */
export type SignInProvider = typeof SIGN_IN_PROVIDERS[number];

/** The provider to fall back on where none is known: Discord, the first of the list. */
export const DEFAULT_SIGN_IN_PROVIDER: SignInProvider = SIGN_IN_PROVIDERS[0];

/**
 * Reads a provider from something untrusted, such as what the browser kept from before a sign-in.
 *
 * @param value anything
 * @returns the provider, or undefined when the value names none
 */
export function signInProvider(value: unknown): SignInProvider | undefined {
  return SIGN_IN_PROVIDERS.find(provider => provider === value);
}
