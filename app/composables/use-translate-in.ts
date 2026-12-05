import type { Language } from "#shared/constants";
import type { Translate } from "~/utils/translate";

/**
 * A translate function for a language its caller names, whatever the page speaks (#545): the Overlay's card speaks its
 * Owner's language on the Overlay and the visitor's in the Landing's Example run, so it takes its language as a prop.
 * The language's messages must be loaded: the page's are, and the Overlay's page loads its Owner's.
 * @param language the language, read on every call, so a render that translates follows a change of it
 * @returns `t` in that language, for a template or a pure text module
 */
export function useTranslateIn(language: () => Language): Translate {
  const { t } = useI18n();
  return (key, named, plural) => plural === undefined
    ? t(key, named ?? {}, {
        locale: language(),
      })
    : t(key, named ?? {}, {
        locale: language(),
        plural,
      });
}
