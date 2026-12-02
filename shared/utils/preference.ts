import type { ThemePreference } from "../constants";
import { THEME_PREFERENCE } from "../constants";
import { parseMotionCookie } from "./motion";

/** A person's Preference (GLOSSARY): their theme and whether they asked for reduced motion. */
export interface Preference {
  theme: ThemePreference;
  reduceMotion: boolean;
}

/**
 * The Preference as the account holds it. The session types both fields as optional; an account without one has
 * the default.
 */
export interface AccountPreference {
  theme?: ThemePreference | null;
  reduceMotion?: boolean | null;
}

/** The two Preference cookies as the browser sent them: anything at all, read by {@link decidePreference}. */
export interface PreferenceCookies {
  theme: unknown;
  reduceMotion: unknown;
}

function parseThemeCookie(raw: unknown): ThemePreference | undefined {
  return THEME_PREFERENCE.find(theme => theme === raw);
}

/**
 * The Preference a page is rendered with (#326, decision 1). Signed in, the account decides and the cookies are
 * never read; signed out, the cookies decide, each on its own, and one nobody can read counts as absent.
 * @param account The signed-in Owner's Preference, or null when signed out.
 * @param cookies The Preference cookies of the request.
 * @returns The Preference that holds.
 */
export function decidePreference(account: AccountPreference | null, cookies: PreferenceCookies): Preference {
  if (account) {
    return {
      theme: account.theme ?? "system",
      reduceMotion: account.reduceMotion ?? false,
    };
  }

  return {
    theme: parseThemeCookie(cookies.theme) ?? "system",
    reduceMotion: parseMotionCookie(cookies.reduceMotion) ?? false,
  };
}

/**
 * Whether motion is reduced: the device's request holds whatever the Preference says, and the Preference reduces
 * it on a device that does not ask.
 * @param reduceMotion The Preference's Reduce motion.
 * @param deviceReduced Whether the device asks for reduced motion.
 * @returns true when either asks.
 */
export function motionIsReduced(reduceMotion: boolean, deviceReduced: boolean) {
  return reduceMotion || deviceReduced;
}
