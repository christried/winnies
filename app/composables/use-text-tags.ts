import type { TextTags } from "#shared/utils/text-tags";

/**
 * Writes a page's text tags (#189, spec #456): `og:title`, `og:description`, `og:site_name` "Winnies" and `og:url`,
 * the page's canonical address (the site's own, `site.url`, whatever host the request came to) with no query string,
 * and `robots: noindex, nofollow` where the tags ask for it. Set in the page's setup, so the server's HTML carries them
 * for an unfurler. The tab title and the `description` meta stay the page's own.
 *
 * @param tags the page's tags from `textTags`, or null for a page that carries none (the Workspace)
 * @param options how the page is tagged besides
 * @param options.keepOutOfSearch `noindex` also while there are no tags (a Shared View whose first load failed)
 * @param options.path the page's address for `og:url` when the page builds it itself (a Shared View's Share Link from
 * `sharePath`, #611); the route's path when it gives none
 */
export function useTextTags(
  tags: () => TextTags | null,
  { keepOutOfSearch = false, path }: { keepOutOfSearch?: boolean; path?: () => string | undefined } = {},
) {
  const route = useRoute();
  const site = useSiteConfig();

  const current = computed(tags);
  useSeoMeta({
    ogTitle: () => current.value?.title,
    ogDescription: () => current.value?.description,
    ogSiteName: () => current.value
      ? "Winnies"
      : undefined,
    ogUrl: () => current.value
      ? new URL(path?.() ?? route.path, site.url).href
      : undefined,
    robots: () => keepOutOfSearch || current.value?.noindex
      ? "noindex, nofollow"
      : undefined,
  });
}
