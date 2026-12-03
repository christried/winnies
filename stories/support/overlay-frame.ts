// A full-screen frame of the Overlay (#447): a 1920 × 1080 browser source with a gameplay stand-in behind it and the
// corner card in its bottom-right corner, as `app/pages/shared/[slug]/overlay.vue` lays it out, from the run's fixtures.
// The story picks the `source` viewport and its own theme and dialect, light and Broadcast whatever the toolbar says
// (`OVERLAY_GLOBALS`): the Overlay is light only (#171). The page sits in `HoldClock`, so a play can stop the clock with
// `holdStill` before the picture.
import type { Component, Slots, VNode } from "vue";
import type { OverlayCardWinnie, OverlayRowChallenge } from "../../app/utils/overlay-card";
import type { PageFill } from "../../app/utils/overlay-paging";
import type { Gameplay } from "./gameplay";
import type { FixtureChallenge } from "./run-fixtures";
import { defineComponent, h } from "vue";
import OverlayCard from "../../app/components/overlay/overlay-card.vue";
import OverlayGone from "../../app/components/overlay/overlay-gone.vue";
import { pageCount, pageOf } from "../../app/utils/overlay-paging";
import { sortChallenges } from "../../shared/utils/sort-challenge";
import { gameplay } from "./gameplay";
import { SAMPLE_CHALLENGES, SAMPLE_WINNIE } from "./run-fixtures";
import { HoldClock } from "./winniebert-picture";

/** The globals of every Overlay story: the source's size, light, Broadcast. */
export const OVERLAY_GLOBALS = {
  theme: "light",
  dialect: "broadcast",
  viewport: { value: "source", isRotated: false },
};

/** A Winnie as the share payload carries it, with its Challenges. */
export type OverlayFixtureWinnie = OverlayCardWinnie & { challenges: (OverlayRowChallenge & Pick<FixtureChallenge, "position">)[] };

/** Frame 18b's Winnie (OverlayFrame.dc.html `single`): five of the sample's Challenges, 2 / 5 Won, Elden Ring running. */
export const SINGLE_PAGE_WINNIE: OverlayFixtureWinnie = {
  name: "Kitty vs. the world",
  totalAccumulatedSeconds: SAMPLE_WINNIE.totalAccumulatedSeconds,
  totalRunningSince: SAMPLE_WINNIE.totalRunningSince,
  challenges: [0, 1, 2, 5, 6].map(i => SAMPLE_CHALLENGES[i]!),
};

/** Frame 18c's Winnie (OverlayFrame.dc.html `pages`): the sample's eight Challenges, 3 / 8 Won, on two pages. */
export const PAGES_WINNIE: OverlayFixtureWinnie = {
  ...SINGLE_PAGE_WINNIE,
  challenges: [...SAMPLE_CHALLENGES],
};

/** Frame 18i's long games (OverlayFrame.dc.html `LONG`), in place of the sample's first, second, third and fifth. */
const LONG_GAMES: Record<number, string> = {
  0: "The Legend of Zelda: Tears of the Kingdom, Master Mode Randomizer Edition",
  1: "Teenage Mutant Ninja Turtles: Shredder’s Revenge, Dimension Shellshock",
  2: "Metal Gear Solid V: The Phantom Pain",
  4: "Dark Souls III: The Fire Fades Edition, Game of the Year",
};

/** Frame 18i's Winnie (`long`): the sample's eight Challenges, four of them with long games. */
export const LONG_NAMES_WINNIE: OverlayFixtureWinnie = {
  name: "Kitty vs. absolutely everyone!",
  totalAccumulatedSeconds: SAMPLE_WINNIE.totalAccumulatedSeconds,
  totalRunningSince: SAMPLE_WINNIE.totalRunningSince,
  challenges: SAMPLE_CHALLENGES.map((c, i) => ({ ...c, game: LONG_GAMES[i] ?? c.game })),
};

/** A Winnie with no Challenges, never started (no frame, docs/design-deviations.md). */
export const EMPTY_OVERLAY_WINNIE: OverlayFixtureWinnie = {
  name: "Speedrun Saturday",
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  challenges: [],
};

/** Where a frame's pages stand, as `useOverlayPaging` hands them to the card (#448). */
export interface OverlayFramePaging {
  /** The page on show, from 0 */
  page: number;
  /** The flips played: a new value flips the card */
  turn: number;
  /** How the active dot fills; `ms` 0 holds it still for a picture */
  fill: PageFill | null;
}

/** Page 1 with its dot empty and still. */
const FIRST_PAGE: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: { from: 0, ms: 0 },
};

/**
 * The Overlay over a stand-in, cut into pages of 5 as the page cuts them (#174).
 *
 * @param winnie the Winnie on show, or null while the page has none (the skeleton, 18a)
 * @param background the gameplay stand-in behind it
 * @param paging where its pages stand, read on every render so a play can turn them; page 1 by default
 * @param slots what the card's slots hold, such as the offline chip (#451)
 * @returns the render function
 */
export function overlayFrame(winnie: OverlayFixtureWinnie | null, background: Gameplay = "busy", paging: () => OverlayFramePaging = () => FIRST_PAGE, slots: Partial<Slots> = {}): () => VNode {
  const sorted = sortChallenges(winnie?.challenges ?? []);
  const Card = defineComponent({
    name: "OverlayFrameCard",
    setup: () => () => {
      const { page, turn, fill } = paging();
      return h(OverlayCard, {
        winnie,
        rows: pageOf(sorted, page),
        pages: pageCount(sorted.length),
        page,
        turn,
        fill,
      }, slots);
    },
  });
  return sourceFrame(Card, background);
}

/**
 * The Overlay's Gone (#451, frame 18h) over a stand-in.
 *
 * @param background the gameplay stand-in behind it
 * @param key raised to show the card afresh, read on every render so a play can replay its entrance
 * @returns the render function
 */
export function overlayGoneFrame(background: Gameplay = "busy", key: () => number = () => 0): () => VNode {
  const Card = defineComponent({
    name: "OverlayFrameGone",
    setup: () => () => h(OverlayGone, {
      key: key(),
    }),
  });
  return sourceFrame(Card, background);
}

/**
 * A 1920 × 1080 browser source: the stand-in, and the page's box over it holding the card.
 *
 * @param card what the page's box holds
 * @param background the gameplay stand-in behind it
 * @returns the render function
 */
function sourceFrame(card: Component, background: Gameplay): () => VNode {
  return () => h(HoldClock, null, () => h("div", {
    style: "position:relative;width:1920px;height:1080px;overflow:hidden",
  }, [
    gameplay(background),
    h("div", { style: "position:absolute;inset:0" }, [
      h(card),
    ]),
  ]));
}
