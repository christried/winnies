import type { Language, Look, ThemePreference } from "../constants";
import { DEFAULT_LOOK, THEME_PREFERENCE } from "../constants";
import { parseLanguageCookie } from "./language";
import { parseLookCookie } from "./look";
import { parseMotionCookie } from "./motion";

/**
 * A person's Preference (GLOSSARY): their theme, whether they asked for reduced motion, their language, null
 * while they never chose one (`resolveLanguage` then gives English), and their Look.
 */
export interface Preference {
  theme: ThemePreference;
  reduceMotion: boolean;
  language: Language | null;
  look: Look;
}

/**
 * The Preference as the account holds it. The session types every field as optional; an account without one has
 * the default, and no language is "not chosen".
 */
export interface AccountPreference {
  theme?: ThemePreference | null;
  reduceMotion?: boolean | null;
  language?: Language | null;
  look?: Look | null;
}

/** The four Preference cookies as the browser sent them: anything at all, read by {@link decidePreference}. */
export interface PreferenceCookies {
  theme: unknown;
  reduceMotion: unknown;
  language: unknown;
  look: unknown;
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
      language: account.language ?? null,
      look: account.look ?? DEFAULT_LOOK,
    };
  }

  return {
    theme: parseThemeCookie(cookies.theme) ?? "system",
    reduceMotion: parseMotionCookie(cookies.reduceMotion) ?? false,
    language: parseLanguageCookie(cookies.language) ?? null,
    look: parseLookCookie(cookies.look) ?? DEFAULT_LOOK,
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
