import type { Translate } from "../../app/utils/translate";
import type { ChallengeStatus, GameMode, Language } from "../constants";
import { DEFAULT_LANGUAGE, LANGUAGES } from "../constants";
import { sortChallenges } from "./sort-challenge";
import { elapsedSeconds, formatDuration } from "./timer";

// The Preview Cards (#189, spec #456): the pictures a link preview shows. Every card is 1200 × 630 and light.

/** The size of every Preview Card, in px: `ogImage.defaults` in nuxt.config.ts and the `og:image` size tags. */
export const PREVIEW_CARD_SIZE = { width: 1200, height: 630 } as const;

/**
 * The address of the Landing's card in a language (#470, #641): the Landing and Gone name the English one, the
 * Changelog the one in its page's language. nuxt-og-image's static form, `/_og/s/<options>.png`, with the component as
 * its option (`c_`) and, but for the default language (`DEFAULT_LANGUAGE`, the card's own default), the card's
 * `language` prop; the size is the module's default. The build prerenders exactly these addresses (`LANDING_CARD_PATHS`,
 * `nitro.prerender.routes`), so each is a file on the host and nothing renders it on request. Not `defineOgImage` on the pages: none of them is prerendered (each is per session or
 * per Share Link), and on a server-rendered page the module names an on-request `/_og/d/` address instead.
 * @param language the language the card speaks
 * @returns the card's address on the site
 */
export function landingCardPath(language: Language): string {
  return language === DEFAULT_LANGUAGE
    ? "/_og/s/c_LandingCard.png"
    : `/_og/s/c_LandingCard,language_${language}.png`;
}

/** The English card's address, which the Landing, Gone and an English Changelog name. */
export const LANDING_CARD_PATH = landingCardPath("en");

/** Every language's card, which the build prerenders. */
export const LANDING_CARD_PATHS = LANGUAGES.map(landingCardPath);

/** How long the edge keeps a Shared View's card: our side adds at most five minutes to an unfurler's cache (#189). */
export const SHARED_CARD_MAX_AGE_SECONDS = 300;

/** A name longer than this many characters is drawn at the smaller size (frame 19d's `ogSpec`). */
const LARGE_NAME_MAX_CHARACTERS = 22;

/** Pips are drawn for up to this many Challenges; past it the bar and the count stand alone (#189). */
const MAX_PIPS = 10;

/** The bar's smallest visible share once one Challenge is won, in percent (`OGCard.dc.html`'s `pctW`). */
const MIN_BAR_PERCENT = 4;

/** How many Challenges the card lists at its top right (#598). */
const LISTED_CHALLENGES = 3;

/** What a Shared View's card reads of a share payload's Challenge: its game, its status and its place in the order. */
export interface SharedCardChallenge {
  game: string;
  status: ChallengeStatus;
  pinned: boolean;
  position: number;
}

/** What a Shared View's card reads of a share payload (`/api/share/…`): the Winnie, the Owner's language, the time. */
export interface SharedCardPayload {
  winnie: {
    name: string;
    totalAccumulatedSeconds: number;
    totalRunningSince: string | null;
    /** Standard or Gauntlet (spec #698); a payload without it reads as Standard. */
    gameMode?: GameMode;
    /** A Gauntlet's current Run; a Standard Winnie's payload carries none. */
    runNumber?: number;
    challenges: readonly SharedCardChallenge[];
  };
  /** The Owner's chosen language, English if they chose none (ADR 0008). */
  language: Language;
  /** The server's clock when the snapshot was read: the moment the card is made. */
  serverNow: string;
}

/**
 * Everything a Shared View's card shows (#471, #611): the name, the Challenges won and in all, the first three
 * Challenges' games, the Total Timer as it stood when the card was made, and the Owner's language. The card's props and
 * so its address, which changes when what the card shows changes: a Won, a language, and the Total Timer's value. Not
 * whether anything runs: the card is never live, so its timer is a plain value (#189, spec #602).
 */
export interface SharedCard {
  name: string;
  /** The language its words speak: the Owner's. */
  language: Language;
  won: number;
  total: number;
  /** The games of the first three Challenges in the Shared View's order: the Owner's words, never translated. */
  challenges: string[];
  /** The Total Timer's seconds when the card was made. */
  totalSeconds: number;
  /** A Gauntlet's current Run (spec #698, #737), which the card names with the Gauntlet; none for a Standard Winnie. */
  run?: number;
}

/** A pip of the card: a Challenge won, or one still open. */
export type SharedCardPip = "won" | "open";

/** Winniebert on the card: Locked in with the headband, or Party once the Winnie is Complete (#598). */
export type SharedCardFigure = "locked-in" | "party";

/** What the card's component draws (frame 19d, `OGCard.dc.html` variant `winnie`, as #189 cut it and #598 fills it). */
export interface SharedCardLook {
  name: string;
  /** The name's font size in px: 76, or 64 past 22 characters. */
  nameSize: 76 | 64;
  /** The games at the top right, one line each; empty for a Winnie with no Challenges. */
  challenges: string[];
  /** "and more" under them when the Winnie has more than three, else null. */
  more: string | null;
  /** The Total Timer's value, as the Total Timer writes it. */
  timer: string;
  /** The pips, the bar and the count; null for a Winnie with no Challenges, which says so instead. */
  progress: {
    /** One per Challenge, the won ones first; null past 10 Challenges. */
    pips: SharedCardPip[] | null;
    /** The bar's filled share in percent: none at 0 won, at least 4 once one is won. */
    barPercent: number;
    /** "N / M won". */
    count: string;
  } | null;
  /** "No Challenges yet" for a Winnie with none, else null. */
  emptyLine: string | null;
  /** The Complete stamp's word, shown with the gold keyline once Complete; null before. */
  complete: string | null;
  /** How Winniebert looks. */
  figure: SharedCardFigure;
  /** The line under the card that points to Winnies. */
  footer: string;
  /** A Gauntlet's chip under the name, "Gauntlet · Run 4" (#737); null for a Standard Winnie. */
  gauntlet: string | null;
}

/**
 * What a Shared View's card shows of a snapshot: one pure function over the share payload.
 *
 * @param payload what the share API answered
 * @returns its name, counts, first three games, the Total Timer's seconds at the payload's moment and the language; a
 *   Gauntlet's Run too (#737)
 */
export function sharedCard(payload: SharedCardPayload): SharedCard {
  const { winnie } = payload;
  return {
    name: winnie.name,
    language: payload.language,
    won: winnie.challenges.filter(challenge => challenge.status === "won").length,
    total: winnie.challenges.length,
    challenges: sortChallenges([...winnie.challenges]).slice(0, LISTED_CHALLENGES).map(challenge => challenge.game),
    totalSeconds: elapsedSeconds({
      accumulatedSeconds: winnie.totalAccumulatedSeconds,
      runningSince: winnie.totalRunningSince,
    }, new Date(payload.serverNow).getTime()),
    ...(winnie.gameMode === "gauntlet" && winnie.runNumber !== undefined && { run: winnie.runNumber }),
  };
}

/**
 * How the card draws what it shows. Pure, so the card's component only draws and a unit test holds each edge state.
 *
 * @param card what the card shows
 * @param t the translate function in the card's language (`card.language`)
 * @returns the name and its size, the list, the timer, the progress or the empty line, the stamp, Winniebert, the footer
 */
export function sharedCardLook(card: SharedCard, t: Translate): SharedCardLook {
  // Characters, not UTF-16 units: an emoji counts once.
  const nameSize = [...card.name].length > LARGE_NAME_MAX_CHARACTERS
    ? 64
    : 76;
  const complete = card.total > 0 && card.won === card.total;
  const percent = card.total === 0
    ? 0
    : Math.round(card.won / card.total * 100);
  return {
    name: card.name,
    nameSize,
    challenges: card.challenges,
    more: card.total > card.challenges.length
      ? t("previewCard.more")
      : null,
    timer: formatDuration(card.totalSeconds),
    progress: card.total === 0
      ? null
      : {
          pips: card.total > MAX_PIPS
            ? null
            : Array.from({ length: card.total }, (_, index) => index < card.won
                ? "won"
                : "open"),
          barPercent: percent === 0
            ? 0
            : Math.max(percent, MIN_BAR_PERCENT),
          count: t("previewCard.count", { won: card.won, total: card.total }),
        },
    emptyLine: card.total === 0
      ? t("previewCard.noChallenges")
      : null,
    complete: complete
      ? t("previewCard.complete")
      : null,
    figure: complete
      ? "party"
      : "locked-in",
    footer: t("previewCard.footer"),
    gauntlet: card.run === undefined
      ? null
      : t("previewCard.gauntlet", { run: card.run }),
  };
}

/**
 * The card's `og:image:alt` (#189), in the card's language.
 *
 * @param card what the card shows
 * @param t the translate function in the card's language
 * @returns "{name} on Winnies: {won} of {total} Challenges won.", or that there are none yet; a Gauntlet's names its Run
 */
export function sharedCardAlt(card: SharedCard, t: Translate): string {
  if (card.run !== undefined) {
    return card.total === 0
      ? t("previewCard.altGauntletEmpty", { name: card.name, run: card.run })
      : t("previewCard.altGauntlet", {
          name: card.name,
          run: card.run,
          won: card.won,
          total: card.total,
        });
  }
  return card.total === 0
    ? t("previewCard.altEmpty", { name: card.name })
    : t("previewCard.alt", { name: card.name, won: card.won, total: card.total });
}
