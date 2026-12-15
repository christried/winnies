// The words a test looks for, in the test's language (#549). The German run mounts every surface's frames in German
// (`./variants.ts`), so a frame's test asks the message files for a label instead of spelling the English one:
// `t("common.close")` reads "Close" in an English variant and "Schließen" in the German run. Called inside the test
// after `mount`, never at a module's top level, where the language is not yet the test's. (A story's play function
// likewise, until #818.)

import type { MessageKey, Translate } from "../../../app/utils/translate";
import type { Language } from "../../../shared/constants";
import { translateWith } from "../../../shared/utils/translate-with";
import { i18n } from "./i18n";

/**
 * The app's message in the language `mount` set for the test: the tests' vue-i18n, which `mount` switches before the
 * part renders (in a story, the decorator in `.storybook/preview.ts`).
 * @param key the message's key
 * @param named the message's named values
 * @param plural the number that picks a plural form
 * @returns the message
 */
export const t: Translate = translateWith(i18n.global.t);

/**
 * A row's control named after what it does and its game, as the row names it ("Pause, Elden Ring").
 * @param label the control's label's key
 * @param game the Challenge's game
 * @returns the accessible name
 */
export function control(label: MessageKey, game: string): string {
  return t("ui.controlName", {
    label: t(label),
    game,
  });
}

/**
 * A pattern that matches a message at the start of a text: an accessible name that goes on after it ("Total Timer,
 * 1:02:03").
 * @param text the message
 * @returns the pattern
 */
export function startsWith(text: string): RegExp {
  return new RegExp(`^${escapeRegExp(text)}`);
}

/**
 * A pattern that matches a message at the end of a text: a timer's spoken state after its digits ("1:02:03, running").
 * @param text the message
 * @returns the pattern
 */
export function endsWith(text: string): RegExp {
  return new RegExp(`${escapeRegExp(text)}$`);
}

/**
 * A text made safe to put into a pattern as it stands.
 * @param text the text
 * @returns the text with every pattern character escaped
 */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * What a play function expects in each language, where the words are not a message: a date or a number in the
 * language's form (`"11/09/26"` in English, `"11.09.26"` in German).
 * @param byLanguage the text in each language
 * @returns the text in the story's language
 */
export function inLanguage(byLanguage: Record<Language, string>): string {
  return byLanguage[i18n.global.locale.value];
}

/**
 * The app's messages in one language whatever the toolbar says: for a surface that speaks a language of its own, as a
 * Shared View's Preview Card speaks its Owner's (#611).
 * @param language the language it speaks
 * @returns `t` in that language
 */
export function speaking(language: Language): Translate {
  return translateWith(i18n.global.t, () => language);
}
