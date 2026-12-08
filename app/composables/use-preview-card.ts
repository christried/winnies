import type { Language } from "#shared/constants";
import type { SharedCard } from "#shared/utils/preview-card";
import { DEFAULT_LANGUAGE } from "#shared/constants";
import { landingCardPath, PREVIEW_CARD_SIZE, SHARED_CARD_MAX_AGE_SECONDS, sharedCardAlt } from "#shared/utils/preview-card";

/**
 * Names a page's Preview Card in its served HTML (#189, spec #456): `og:image` with its size and type, and the large
 * card for X (`twitter:card`), which otherwise draws a thumbnail. Set in the page's setup, beside its text tags, so the
 * server's HTML carries it for an unfurler.
 *
 * - The Landing's card (#470), which the Landing, the Changelog and Gone name, at the address the build prerendered it
 *   to, on the site's own address (`site.url`), as a Shared View's card is. English, but on the Changelog, which names
 *   the card in its page's language (#641).
 * - A Shared View's own card (#471, #611), rendered on request: nuxt-og-image names it with the same tags and its alt
 *   line in the Owner's language, at an address made of what the card shows, so the address changes when the card
 *   does (a Won, the Total Timer's value, the language), and the edge keeps it for five minutes. Read once, when the
 *   page is set up: an unfurler reads the server's HTML, and what the page shows later changes nothing in it.
 *
 * @param card `landing` for the Landing's card, what a Shared View's card shows, or null for a page that names none
 * (the Workspace, the Overlay, a Shared View whose first load failed)
 * @param options how the Landing's card is named
 * @param options.language the language the Landing's card speaks, English when not given
 */
export function usePreviewCard(card: () => "landing" | SharedCard | null, { language }: { language?: () => Language } = {}) {
  const site = useSiteConfig();

  const shared = card();
  // The alt line speaks the Owner's language, whose messages the page has loaded (`useMessagesOf`).
  const t = useTranslateIn(() => shared !== null && shared !== "landing"
    ? shared.language
    : DEFAULT_LANGUAGE);
  if (shared !== null && shared !== "landing") {
    defineOgImage("SharedCard", { card: shared }, {
      alt: sharedCardAlt(shared, t),
      cacheMaxAgeSeconds: SHARED_CARD_MAX_AGE_SECONDS,
    });
  }

  const landing = computed(() => card() === "landing");
  useSeoMeta({
    ogImage: () => landing.value
      ? new URL(landingCardPath(language?.() ?? DEFAULT_LANGUAGE), site.url).href
      : undefined,
    ogImageWidth: () => landing.value
      ? PREVIEW_CARD_SIZE.width
      : undefined,
    ogImageHeight: () => landing.value
      ? PREVIEW_CARD_SIZE.height
      : undefined,
    ogImageType: () => landing.value
      ? "image/png"
      : undefined,
    twitterCard: () => landing.value
      ? "summary_large_image"
      : undefined,
  });
}
