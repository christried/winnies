import type { Language } from "../constants";

// vue-i18n's `t` as the pure text modules take it (spec #483): the client's seam (`Translate`, `app/utils/translate.ts`),
// a test's (`tests/support/translator.ts`), the component tests' (`tests/components/support/words.ts`) and the server's
// own words (`server/utils/server-words.ts`, #623). Shared, so the server reaches no runtime code of the client's. It
// knows no message key: a caller gives the result its type, the client's `Translate`, whose keys the English file decides.

/** vue-i18n's `t` as the seam calls it: a key, the named values, and the plural and locale as options. */
export type I18nTranslate = (
  key: string,
  named: Record<string, unknown>,
  options: { plural?: number; locale?: string },
) => string;

/**
 * A translate function over a vue-i18n `t`: a key, its named values and the number that picks a plural form.
 * @param t vue-i18n's `t`
 * @param language the language to speak, read on every call; left out, the `t`'s own locale
 * @returns `t` as a function of the key, the named values and the plural, which a `Translate` takes
 */
export function translateWith(t: I18nTranslate, language?: () => Language): (key: string, named?: Record<string, unknown>, plural?: number) => string {
  return (key, named, plural) => t(key, named ?? {}, {
    ...(plural !== undefined && { plural }),
    ...(language && {
      locale: language(),
    }),
  });
}
