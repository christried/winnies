import { DEFAULT_LANGUAGE } from "../shared/constants";

// vue-i18n's own options. English is the fallback (spec #483): a key the reader's language lacks reads English
// instead of its own name. The completeness check keeps that from happening in a build.
export default defineI18nConfig(() => ({
  fallbackLocale: DEFAULT_LANGUAGE,
}));
