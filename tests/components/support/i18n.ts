import { createI18n } from "vue-i18n";
import de from "../../../i18n/locales/de.json";
import en from "../../../i18n/locales/en.json";

/**
 * The component tests' vue-i18n over the app's own message files, as the i18n module sets it up in the app: English
 * and German, English as the fallback. One instance for every test; `mount` sets its locale from the variant and the
 * test's globals (`./mount.ts`). The stories share it until #818 (`.storybook/preview.ts`).
 */
export const i18n = createI18n({
  legacy: false,
  locale: "en",
  fallbackLocale: "en",
  messages: { en, de },
});
