import type { Language } from "../../shared/constants";

/** One radio of the settings controller's language choice. */
export interface LanguageOption {
  value: Language;
  /** The language's name in itself: the radio's visible word and its accessible name, never translated. */
  name: string;
}

/**
 * The languages a person can choose, each named in itself (spec #483, user story 3), so that everyone finds theirs
 * whatever the page speaks. Not in the message files: the names are the same in every language.
 */
export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { value: "en", name: "English" },
  { value: "de", name: "Deutsch" },
];
