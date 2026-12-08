import type en from "../../i18n/locales/en.json";

// The seam between the message files and the pure text modules (spec #483): a module that returns wording (a toast, a
// refusal, an announcement, a tab title) takes the translate function as a parameter instead of reaching for the app's,
// so a node test runs it with `tests/support/translator.ts`. A component hands it `useI18n().t`. A `Translate` over a
// vue-i18n `t` is `translateWith`'s (`shared/utils/translate-with.ts`), which the server's own words use too.

type KeyPaths<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : `${K}.${KeyPaths<T[K]>}`;
}[keyof T & string];

/** Every message key, read off the English file: a typo fails the typecheck. */
export type MessageKey = KeyPaths<typeof en>;

/**
 * The translate function a text module takes: vue-i18n's `t`, narrowed to the message files' keys.
 * @param key the message's key
 * @param named the message's named values, `{name}` in the message
 * @param plural the number that picks the plural form of a `one | many` message
 */
export type Translate = (key: MessageKey, named?: Record<string, unknown>, plural?: number) => string;
