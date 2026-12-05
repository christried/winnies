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
 * The language of someone who never chose one (ADR 0008): German if their browser lists German first, English
 * otherwise. Only the first entry counts, whatever weights the list carries: a browser sends its languages in the
 * person's order.
 * @param acceptLanguage The request's `Accept-Language`, or the browser's languages joined by commas.
 * @returns German or English.
 */
export function languageOfRequest(acceptLanguage: string | null | undefined): Language {
  const first = (acceptLanguage ?? "").split(",")[0]!.split(";")[0]!.trim().toLowerCase();
  return first === "de" || first.startsWith("de-")
    ? "de"
    : DEFAULT_LANGUAGE;
}

/**
 * The language a page is rendered in: the Preference's when one was chosen, the request's otherwise.
 * @param chosen The Preference's language, or null when none was chosen.
 * @param acceptLanguage The request's `Accept-Language`.
 * @returns German or English.
 */
export function resolveLanguage(chosen: Language | null, acceptLanguage: string | null | undefined): Language {
  return chosen ?? languageOfRequest(acceptLanguage);
}
