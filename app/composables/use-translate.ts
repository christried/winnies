import type { Translate } from "~/utils/translate";

/**
 * The reader's translate function where no component's setup is running: a store's action, a request's catch block.
 * A component uses `useI18n().t`.
 *
 * @returns the i18n module's `t`, in the language the page speaks
 */
export function useTranslate(): Translate {
  return useNuxtApp().$i18n.t as Translate;
}
