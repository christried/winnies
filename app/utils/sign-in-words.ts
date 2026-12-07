import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import type { MessageKey } from "./translate";

/** What a sign-in says about its provider (#574): each a whole sentence of its own, never one glued from a name. */
export interface SignInWords {
  /** The button: "Sign in with Twitch". */
  signIn: MessageKey;
  /** The button's short label in a menu under a "Sign in" button, which says the rest: "With Twitch" (#606). */
  menuItem: MessageKey;
  /** The button once pressed, until the page leaves: "Redirecting to Twitch…". */
  redirecting: MessageKey;
  /** A sign-in that failed or could not start: "Couldn’t sign you in with Twitch." */
  failed: MessageKey;
}

/** The words of each provider's sign-in. A pure module, so the Copy dialog's prompt reads it without Nuxt. */
export const SIGN_IN_WORDS: Record<SignInProvider, SignInWords> = {
  discord: {
    signIn: "account.signInWithDiscord",
    menuItem: "account.withDiscord",
    redirecting: "account.redirectingToDiscord",
    failed: "account.signInFailedDiscord",
  },
  twitch: {
    signIn: "account.signInWithTwitch",
    menuItem: "account.withTwitch",
    redirecting: "account.redirectingToTwitch",
    failed: "account.signInFailedTwitch",
  },
};
