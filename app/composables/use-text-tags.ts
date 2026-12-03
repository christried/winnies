import type { TextTags } from "#shared/utils/text-tags";

/**
 * Writes a page's text tags (#189, spec #456): `og:title`, `og:description`, `og:site_name` "Winnies" and `og:url`,
 * the page's address with no query string, and `robots: noindex, nofollow` where the tags ask for it. Set in the page's
 * setup, so the server's HTML carries them for an unfurler. The tab title and the `description` meta stay the page's own.
 *
 * @param tags the page's tags from `textTags`, or null for a page that carries none (the Workspace)
 * @param keepOutOfSearch `noindex` also while there are no tags (a Shared View whose first load failed)
 */
export function useTextTags(tags: () => TextTags | null, keepOutOfSearch = false) {
  const route = useRoute();
  const { origin } = useRequestURL();

  const current = computed(tags);
  useSeoMeta({
    ogTitle: () => current.value?.title,
    ogDescription: () => current.value?.description,
    ogSiteName: () => current.value
      ? "Winnies"
      : undefined,
    ogUrl: () => current.value
      ? `${origin}${route.path}`
      : undefined,
    robots: () => keepOutOfSearch || current.value?.noindex
      ? "noindex, nofollow"
      : undefined,
  });
}
