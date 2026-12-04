import { LANDING_CARD_PATH, PREVIEW_CARD_SIZE } from "#shared/utils/preview-card";

/**
 * Names a page's Preview Card in its served HTML (#189, spec #456): `og:image` with its size and type, and the large
 * card for X (`twitter:card`), which otherwise draws a thumbnail. Today the one card is the Landing's (#470), which the
 * Landing, the Changelog and Gone name, at the address the build prerendered it to. Set in the page's setup, beside its
 * text tags, so the server's HTML carries it for an unfurler.
 *
 * @param card `landing` for the Landing's card, or null for a page that names none (the Workspace, a Shared View
 * until its own card, the Overlay)
 */
export function usePreviewCard(card: () => "landing" | null) {
  const { origin } = useRequestURL();

  const current = computed(card);
  useSeoMeta({
    ogImage: () => current.value
      ? `${origin}${LANDING_CARD_PATH}`
      : undefined,
    ogImageWidth: () => current.value
      ? PREVIEW_CARD_SIZE.width
      : undefined,
    ogImageHeight: () => current.value
      ? PREVIEW_CARD_SIZE.height
      : undefined,
    ogImageType: () => current.value
      ? "image/png"
      : undefined,
    twitterCard: () => current.value
      ? "summary_large_image"
      : undefined,
  });
}
