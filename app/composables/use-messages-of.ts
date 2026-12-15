import type { Language } from "#shared/constants";

/**
 * Loads a language's messages that the page may not speak itself (#611): a Shared View's Preview Card and text tags
 * speak its Owner's language, whatever the Viewer's is, and Nuxt's i18n loads a page's own language only. It loads at
 * once, and again whenever the language changes in the browser; on the server a component's render also waits for it
 * (`onServerPrefetch`). A caller that writes the words during its setup, as the page's alt line, awaits the promise.
 * Outside the Nuxt app (a component test) every language is loaded already, and this does nothing.
 *
 * @param language the language, or undefined while it is not known yet
 * @returns the first load
 */
export function useMessagesOf(language: () => Language | undefined): Promise<void> {
  const i18n = tryUseNuxtApp()?.$i18n;
  if (!i18n)
    return Promise.resolve();
  const load = async () => {
    const next = language();
    if (next)
      await i18n.loadLocaleMessages(next);
  };
  const first = load();
  onServerPrefetch(() => first);
  if (import.meta.client)
    watch(language, load);
  return first;
}
