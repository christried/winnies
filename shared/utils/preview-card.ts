// The Preview Cards (#189, spec #456): the pictures a link preview shows. Every card is 1200 × 630 and light.

/** The size of every Preview Card, in px: `ogImage.defaults` in nuxt.config.ts and the `og:image` size tags. */
export const PREVIEW_CARD_SIZE = { width: 1200, height: 630 } as const;

/**
 * The address of the Landing's card, which the Landing, the Changelog and Gone name (#470). nuxt-og-image's static
 * form, `/_og/s/<options>.png`, with the component as its one option (`c_`); the size is the module's default. The
 * build prerenders exactly this address (`nitro.prerender.routes`), so it is a file on the host and nothing renders
 * it on request. Not `defineOgImage` on the pages: none of them is prerendered (each is per session or per Share
 * Link), and on a server-rendered page the module names an on-request `/_og/d/` address instead.
 */
export const LANDING_CARD_PATH = "/_og/s/c_LandingCard.png";
