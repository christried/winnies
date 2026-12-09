import type { Language } from "../constants";
import { DEFAULT_LANGUAGE, LANGUAGES } from "../constants";

/**
 * Reads the language cookie.
 * @param raw The cookie's decoded value.
 * @returns The language it names; undefined for anything else.
 */
export function parseLanguageCookie(raw: unknown): Language | undefined {
  return LANGUAGES.find(language => language === raw);
}

/**
 * The language a page is rendered in: the Preference's when one was chosen, English otherwise (ADR 0010). The browser's
 * languages and the request's `Accept-Language` are not read: the same link looks the same for whoever opens it.
 * @param chosen The Preference's language, or null when none was chosen.
 * @returns German or English.
 */
export function resolveLanguage(chosen: Language | null): Language {
  return chosen ?? DEFAULT_LANGUAGE;
}
