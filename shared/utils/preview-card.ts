import type { CompletableChallenge } from "./winnie-completion";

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

/** How long the edge keeps a Shared View's card: our side adds at most five minutes to an unfurler's cache (#189). */
export const SHARED_CARD_MAX_AGE_SECONDS = 300;

/** A name longer than this many characters is drawn at the smaller size (frame 19d's `ogSpec`). */
const LARGE_NAME_MAX_CHARACTERS = 22;

/** Pips are drawn for up to this many Challenges; past it the bar and the count stand alone (#189). */
const MAX_PIPS = 10;

/** The bar's smallest visible share once one Challenge is won, in percent (`OGCard.dc.html`'s `pctW`). */
const MIN_BAR_PERCENT = 4;

/** What a Shared View's card reads of a share payload: the name and the Challenges' statuses. */
export interface SharedCardWinnie {
  name: string;
  challenges: readonly CompletableChallenge[];
}

/**
 * Everything a Shared View's card shows (#471): the name, the Challenges won and the Challenges in all. The card's
 * props and so its address, which changes when what the card shows changes and at no other time. No timer and no
 * running state: a card cached by an unfurler claims nothing about now (#189).
 */
export interface SharedCard {
  name: string;
  won: number;
  total: number;
}

/** A pip of the card: a Challenge won, or one still open. */
export type SharedCardPip = "won" | "open";

/** What the card's component draws (frame 19d, `OGCard.dc.html` variant `winnie`, cut by #189). */
export interface SharedCardLook {
  name: string;
  /** The name's font size in px: 76, or 64 past 22 characters. */
  nameSize: 76 | 64;
  /** The pips, the bar and the count; null for a Winnie with no Challenges, which says so instead. */
  progress: {
    /** One per Challenge, the won ones first; null past 10 Challenges. */
    pips: SharedCardPip[] | null;
    /** The bar's filled share in percent: none at 0 won, at least 4 once one is won. */
    barPercent: number;
    /** "N / M won". */
    count: string;
  } | null;
  /** Complete: the stamp and the gold keyline. */
  complete: boolean;
}

/**
 * What a Shared View's card shows of a snapshot.
 *
 * @param winnie the share payload's Winnie
 * @returns its name and its won and total counts
 */
export function sharedCard(winnie: SharedCardWinnie): SharedCard {
  return {
    name: winnie.name,
    won: winnie.challenges.filter(challenge => challenge.status === "won").length,
    total: winnie.challenges.length,
  };
}

/**
 * How the card draws what it shows. Pure, so the card's component only draws and a unit test holds each edge state.
 *
 * @param card what the card shows
 * @returns the name and its size, the progress or none, and whether the Complete stamp and keyline show
 */
export function sharedCardLook(card: SharedCard): SharedCardLook {
  // Characters, not UTF-16 units: an emoji counts once.
  const nameSize = [...card.name].length > LARGE_NAME_MAX_CHARACTERS
    ? 64
    : 76;
  if (card.total === 0) {
    return {
      name: card.name,
      nameSize,
      progress: null,
      complete: false,
    };
  }

  const percent = Math.round(card.won / card.total * 100);
  return {
    name: card.name,
    nameSize,
    progress: {
      pips: card.total > MAX_PIPS
        ? null
        : Array.from({ length: card.total }, (_, index) => index < card.won
            ? "won"
            : "open"),
      barPercent: percent === 0
        ? 0
        : Math.max(percent, MIN_BAR_PERCENT),
      count: `${card.won} / ${card.total} won`,
    },
    complete: card.won === card.total,
  };
}

/**
 * The card's `og:image:alt` (#189).
 *
 * @param card what the card shows
 * @returns "{name} on Winnies: {won} of {total} Challenges won.", or that there are none yet
 */
export function sharedCardAlt(card: SharedCard): string {
  return card.total === 0
    ? `${card.name} on Winnies: No Challenges yet.`
    : `${card.name} on Winnies: ${card.won} of ${card.total} Challenges won.`;
}
