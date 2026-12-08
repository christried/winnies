import type { Translate } from "../../app/utils/translate";
import type { Language } from "../../shared/constants";
import { createI18n } from "vue-i18n";
import de from "../../i18n/locales/de.json";
import en from "../../i18n/locales/en.json";
import { translateWith } from "../../shared/utils/translate-with";

// Words the server itself sends out (#623): what it posts to Discord, in the Owner's language (spec #603, Words). The
// message files are the client's, read with vue-i18n as the client reads them, so a message keeps its named values and
// plural forms.
const i18n = createI18n({
  legacy: false,
  locale: "en",
  fallbackLocale: "en",
  messages: { en, de },
});

/**
 * The translate function for one language, for the server's own words.
 * @param language the language to speak: the Owner's, English when they chose none
 * @returns `t`
 */
export function serverWords(language: Language): Translate {
  return translateWith(i18n.global.t, () => language);
}
