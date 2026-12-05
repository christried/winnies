import type { Translate } from "../../app/utils/translate";
import type { Language } from "../../shared/constants";
import { createI18n } from "vue-i18n";
import de from "../../i18n/locales/de.json";
import en from "../../i18n/locales/en.json";

/**
 * The translate function a pure text module takes, for a test: vue-i18n's own over the real message files, so plural
 * forms and named values behave as in the app.
 * @param language the language it speaks
 * @returns `t`
 */
export function translatorFor(language: Language): Translate {
  const i18n = createI18n({
    legacy: false,
    locale: language,
    fallbackLocale: "en",
    messages: { en, de },
  });
  return (key, named, plural) => plural === undefined
    ? i18n.global.t(key, named ?? {})
    : i18n.global.t(key, named ?? {}, plural);
}
