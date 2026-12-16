// A full-screen frame of the Overlay (#447): a 1920 × 1080 browser source with a gameplay stand-in behind it and the
// corner card in its bottom-right corner, as `app/pages/s/[segment]/overlay.vue` lays it out, from the run's fixtures,
// with the Complete banner over it once the Winnie is Complete and no stamp is on (#450).
// The test mounts it at the `source` viewport, light whatever the variant (`OVERLAY_MOUNT`): the Overlay is light only
// (#171), and Broadcast, which its frame tag pins. The page sits in `HoldClock`, so a test can stop the clock with
// `holdStill` before the end.
import type { Component, Ref, Slots, VNode } from "vue";
import type { Gameplay } from "../../../app/utils/gameplay";
import type { OverlayCardWinnie, OverlayRowChallenge } from "../../../app/utils/overlay-card";
import type { PageFill, PagingStamp } from "../../../app/utils/overlay-paging";
import type { SharedWinnie } from "../../../app/utils/shared-view";
import type { Language } from "../../../shared/constants";
import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { MountOptions } from "./mount";
import type { FixtureChallenge } from "./run-fixtures";
import { defineComponent, h } from "vue";
import OverlayCard from "../../../app/components/overlay/overlay-card.vue";
import OverlayCompleteBanner from "../../../app/components/overlay/overlay-complete-banner.vue";
import OverlayGone from "../../../app/components/overlay/overlay-gone.vue";
import OverlayWonStamp from "../../../app/components/overlay/overlay-won-stamp.vue";
import { gameplay } from "../../../app/utils/gameplay";
import { overlayInLook } from "../../../app/utils/overlay-look/in-look";
import { overlayPaging } from "../../../app/utils/overlay-look/paging";
import { overlayShowsPlayers } from "../../../app/utils/overlay-look/players";
import { pageCount, pagedRows, pageOf, pageRowCount, shownRows } from "../../../app/utils/overlay-paging";
import { runView, sharedGauntlet } from "../../../app/utils/shared-view";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { isWinnieComplete } from "../../../shared/utils/winnie-completion";
import { LOSSES_WINNIE, OVERSHOOT_WINNIE, SAMPLE_CHALLENGES, SAMPLE_WINNIE } from "./run-fixtures";
import { HoldClock } from "./winniebert-picture";

/** How every Overlay frame is mounted: the source's size, light (`mount(frame, { ...OVERLAY_MOUNT, motion })`). */
export const OVERLAY_MOUNT = {
  globals: { theme: "light" },
  viewport: "source",
} as const satisfies Pick<MountOptions, "globals" | "viewport">;

/** A Winnie as the share payload carries it, with its Challenges. */
export type OverlayFixtureWinnie = OverlayCardWinnie & { challenges: OverlayFixtureChallenge[] };

/** A Challenge of such a Winnie: what the row reads, and the position that orders it. */
type OverlayFixtureChallenge = OverlayRowChallenge & Pick<FixtureChallenge, "position">;

/**
 * The Overlay settings the hand-off's frames draw (18a to 29e): Faces, Losses and Players on, no Variants, no Pinned
 * marker and no Winniebert. A new Streamer's defaults differ (spec #807 stories 26–28, #826); the frames' tests keep the
 * look they pin.
 */
export const FRAME_SETTINGS: Readonly<OverlaySettings> = Object.freeze({
  ...OVERLAY_SETTINGS_DEFAULTS,
  showConditions: false,
  showLosses: true,
  showFaces: true,
  showPinned: false,
  showPlayers: true,
  showWinniebert: false,
});

/** Frame 18b's Winnie (OverlayFrame.dc.html `single`): five of the sample's Challenges, 2 / 5 Won, Elden Ring running. */
export const SINGLE_PAGE_WINNIE: OverlayFixtureWinnie = {
  name: "Kitty vs. the world",
  totalAccumulatedSeconds: SAMPLE_WINNIE.totalAccumulatedSeconds,
  totalRunningSince: SAMPLE_WINNIE.totalRunningSince,
  givenUpAt: null,
  challenges: [0, 1, 2, 5, 6].map(i => SAMPLE_CHALLENGES[i]!),
};

/** Frame 23e's Winnie (spec #165, #723): frame 18b's page given up, every timer stopped where it stood. */
export const GIVEN_UP_OVERLAY_WINNIE: OverlayFixtureWinnie = {
  ...SINGLE_PAGE_WINNIE,
  totalRunningSince: null,
  givenUpAt: "2026-01-01T09:30:00.000Z",
  challenges: (SINGLE_PAGE_WINNIE.challenges as OverlayFixtureChallenge[]).map(c => ({ ...c, runningSince: null })),
};

/**
 * Frame 07a on the Overlay (#621, OverlayFrameP6.dc.html): the single page with Super Mario 64 past its Target, 132 / 120
 * and so Won, and Tetris Effect at its Target. 4 / 5 Won, Elden Ring running.
 */
export const OVERSHOOT_OVERLAY_WINNIE: OverlayFixtureWinnie = {
  ...SINGLE_PAGE_WINNIE,
  challenges: [0, 1, 5, 6, 7].map(i => OVERSHOOT_WINNIE.challenges[i]!),
};

/**
 * Losses on the Overlay (#620; frame 06a draws none there): frame 18b's page while the Winnie tracks Losses, 31 on Elden
 * Ring and 17 on Hades, 0 on the rest, with Super Mario 64 past its Target (132 / 120) beside its Losses. 3 / 5 Won.
 */
export const LOSSES_OVERLAY_WINNIE: OverlayFixtureWinnie = {
  ...SINGLE_PAGE_WINNIE,
  trackLosses: true,
  challenges: [0, 1, 2, 5, 6].map(i => LOSSES_WINNIE.challenges[i]!).map(c => c.game === "Super Mario 64"
    ? { ...c, status: "won", count: 132 }
    : c),
};

/** Frame 18c's Winnie (OverlayFrame.dc.html `pages`): the sample's eight Challenges, 3 / 8 Won, on two pages. */
export const PAGES_WINNIE: OverlayFixtureWinnie = {
  ...SINGLE_PAGE_WINNIE,
  challenges: [...SAMPLE_CHALLENGES],
};

/** Frame 18c's Winnie without Tetris Effect: seven Challenges, which deal unevenly as 4 and 3 (#504). */
export const UNEVEN_PAGES_WINNIE: OverlayFixtureWinnie = {
  ...PAGES_WINNIE,
  challenges: SAMPLE_CHALLENGES.filter(c => c.game !== "Tetris Effect"),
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
  givenUpAt: null,
  challenges: SAMPLE_CHALLENGES.map((c, i) => ({ ...c, game: LONG_GAMES[i] ?? c.game })),
};

/** A Winnie with no Challenges, never started (no frame, docs/design-deviations.md). */
export const EMPTY_OVERLAY_WINNIE: OverlayFixtureWinnie = {
  name: "Speedrun Saturday",
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  givenUpAt: null,
  challenges: [],
};

/** The sample's Elden Ring, the Pinned Challenge that runs in frames 18b and 18c. */
const ELDEN_RING = SAMPLE_CHALLENGES[0]!;

/** The id of the Challenge that is Won in frame 18d: Elden Ring. */
export const JUST_WON_ID = ELDEN_RING.id;

/**
 * A Winnie whose Elden Ring was just Won: its Challenge Timer and the Total Timer have stopped.
 * @param winnie the Winnie before the Won
 * @returns the Winnie after it
 */
function withEldenRingWon(winnie: OverlayFixtureWinnie): OverlayFixtureWinnie {
  return {
    ...winnie,
    totalRunningSince: null,
    challenges: (winnie.challenges as OverlayFixtureChallenge[]).map(c => c.id === JUST_WON_ID
      ? { ...c, status: "won", runningSince: null }
      : c),
  };
}

/** Frame 18d's Winnie (OverlayFrame.dc.html `won`): frame 18c's with Elden Ring just Won, 4 / 8 Won, paused. */
export const JUST_WON_WINNIE = withEldenRingWon(PAGES_WINNIE);

/** Frame 18b's Winnie with Elden Ring just Won, 3 / 5 Won: one page, on which the row's travel stays in sight. */
export const JUST_WON_SINGLE_PAGE_WINNIE = withEldenRingWon(SINGLE_PAGE_WINNIE);

/**
 * A Winnie with every Challenge Won: its timers stopped, each Counter at its Target.
 * @param winnie the Winnie before
 * @returns the Winnie Complete
 */
function allWon(winnie: OverlayFixtureWinnie): OverlayFixtureWinnie {
  return {
    ...winnie,
    totalRunningSince: null,
    challenges: (winnie.challenges as OverlayFixtureChallenge[]).map(c => ({
      ...c,
      status: "won",
      runningSince: null,
      count: c.target > 0
        ? c.target
        : c.count,
    })),
  };
}

/** Frames 18e and 18f's Winnie (OverlayFrame.dc.html `complete`): frame 18c's with every Challenge Won, 8 / 8. */
export const COMPLETE_OVERLAY_WINNIE = allWon(PAGES_WINNIE);

/** Where a frame's pages stand, as `useOverlayPaging` hands them to the card (#448). */
export interface OverlayFramePaging {
  /** The page on show, from 0 */
  page: number;
  /** The flips played: a new value flips the card */
  turn: number;
  /** How the active dot fills; `ms` 0 holds it still for a picture */
  fill: PageFill | null;
  /** The Won on its way through its stamp (#449); none by default */
  stamp?: PagingStamp | null;
  /** The Wons waiting for their stamp, their rows still open; none by default */
  queue?: readonly string[];
  /** The Complete entrance plays (#450); a new true value plays it */
  entrance?: boolean;
}

/** Elden Ring waits for its stamp, its row still open: where a stamp test's pages stand before its steps move them on. */
export const STAMP_WAITING: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: null,
  queue: [JUST_WON_ID],
};

/**
 * Moves a stamp test's pages on to a phase of Elden Ring's stamp, or past it.
 * @param paging the test's pages, which its frame reads
 * @param phase the stamp's phase, or null once it has left
 */
export function stampPhase(paging: Ref<OverlayFramePaging>, phase: "show" | "leave" | null) {
  paging.value = {
    page: 0,
    turn: 0,
    fill: null,
    stamp: phase && { id: JUST_WON_ID, phase, until: 0 },
  };
}

/** Page 1 with its dot empty and still. */
const FIRST_PAGE: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: { from: 0, ms: 0 },
};

/**
 * The Overlay over a stand-in, dealt into pages as the page deals them (#174, #504): of at most 5, or of the Owner's
 * chosen count capped at what fits the frame, with the Won ones hidden when asked (#688). The WON! stamp is over the
 * card while the paging shows one (#449).
 *
 * @param snapshot the Winnie on show, or null while the page has none (the skeleton, 18a); a Gauntlet's snapshot shows its line and its Run (#737)
 * @param background the gameplay stand-in behind it
 * @param paging where its pages stand, read on every render so a test can turn them; page 1 by default
 * @param slots what the card's slots hold, such as the offline chip (#451)
 * @param language the language the card, its banner and its stamp speak, as the page hands them its Owner's (#545)
 * @param chosen the Owner's Overlay settings, which the card applies in their Look and the pages follow (#688, #720); the frames' look by default
 * @param over what the page lays over the whole source, such as a Gauntlet's Reset card (#737)
 * @returns the render function
 */
export function overlayFrame(snapshot: OverlayFixtureWinnie | SharedWinnie | null, background: Gameplay = "busy", paging: () => OverlayFramePaging = () => FIRST_PAGE, slots: Partial<Slots> = {}, language: Language = "en", chosen: OverlaySettings = FRAME_SETTINGS, over?: () => VNode | null): () => VNode {
  // As the page reads them: in its Look, so Minimal shows no Faces, Winniebert or confetti, and no banner or stamp (#720).
  const settings = overlayInLook(chosen);
  const kawaii = settings.look === "kawaii";
  // A Gauntlet (#737), as the page reads it: its line and rows' Lives, and its rows as they stand in the Run
  const gauntlet = snapshot && "gameMode" in snapshot
    ? sharedGauntlet(snapshot)
    : null;
  const winnie = snapshot && (gauntlet
    ? {
        ...snapshot,
        challenges: snapshot.challenges.map(runView),
      }
    : snapshot) as OverlayFixtureWinnie | null;
  const config = overlayPaging(settings, {
    players: overlayShowsPlayers(winnie, settings),
  });
  const Card = defineComponent({
    name: "OverlayFrameCard",
    setup: () => () => {
      const { page, turn, fill, stamp = null, queue = [], entrance = false } = paging();
      const shown = shownRows(winnie?.challenges ?? [], { stamp, queue });
      const paged = pagedRows(winnie?.challenges ?? [], { stamp, queue, config });
      const on = stamp && (stamp.phase === "show" || stamp.phase === "leave")
        ? stamp
        : null;
      // The resting Complete (#450) once the last stamp has left, as the page decides it.
      const complete = !!winnie && !stamp && isWinnieComplete(shown);
      const card = h(OverlayCard, {
        winnie: winnie && { ...winnie, challenges: shown },
        gauntlet,
        language,
        complete,
        entrance,
        settings,
        rows: pageOf(paged, page, config.size),
        tallest: pageRowCount(paged.length, config.size),
        pages: pageCount(paged.length, config.size),
        page,
        turn,
        fill,
        won: on?.id ?? null,
      }, {
        above: () => complete && kawaii
          ? h(OverlayCompleteBanner, {
              language,
              won: shown.length,
              total: shown.length,
            })
          : null,
        over: () => on && kawaii
          ? h(OverlayWonStamp, {
              key: on.id,
              language,
              game: shown.find(c => c.id === on.id)?.game ?? "",
              leaving: on.phase === "leave",
            })
          : null,
        ...slots,
      });
      return over
        ? [
            card,
            over(),
          ]
        : card;
    },
  });
  return sourceFrame(Card, background);
}

/**
 * The Overlay's Gone (#451, frame 18h) over a stand-in.
 *
 * @param background the gameplay stand-in behind it
 * @param key raised to show the card afresh, read on every render so a test can replay its entrance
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
